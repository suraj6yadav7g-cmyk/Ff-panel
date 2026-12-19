import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  notifications,
  orders,
  products,
  storeSettings,
  users,
} from './src/db/schema.ts';
import {
  ensureSeeded,
  ensureStorageDirs,
  PRIVATE_APKS_DIR,
  PRIVATE_DELIVERABLES_DIR,
  PRIVATE_SCREENSHOTS_DIR,
  PUBLIC_UPLOADS_DIR,
} from './src/db/seed.ts';
import {
  AuthRequest,
  hashPasscode,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signAdminToken,
  verifyPasscodeHash,
} from './src/middleware/auth.ts';

dotenv.config();

const PORT = 3000;

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadApkMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

function isZipApkBuffer(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  return (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

function detectImageExtension(buffer: Buffer): '.png' | '.jpg' | '.webp' | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return '.png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

function safeResolveInside(baseDir: string, filename: string): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const clean = path.basename(filename);
  if (!clean || clean !== filename || clean.includes('..')) return null;
  const resolved = path.resolve(baseDir, clean);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

function toPublicSettings(row: typeof storeSettings.$inferSelect) {
  return {
    id: row.id,
    storeName: row.storeName,
    sellerName: row.sellerName,
    sellerTitle: row.sellerTitle,
    sellerBio: row.sellerBio,
    sellerAvatarUrl: row.sellerAvatarUrl,
    whatsappNumber: row.whatsappNumber,
    supportEmail: row.supportEmail,
    upiId: row.upiId,
    upiMerchantName: row.upiMerchantName,
    customQrUrl: row.customQrUrl,
    updatedAt: row.updatedAt,
  };
}

function toPublicProduct(row: typeof products.$inferSelect) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    shortDescription: row.shortDescription,
    fullDescription: row.fullDescription,
    priceInr: row.priceInr,
    availability: row.availability,
    isFeatured: row.isFeatured,
    isLatest: row.isLatest,
    thumbnailUrl: row.thumbnailUrl,
    screenshots: row.screenshots,
    features: row.features,
    supportedPlatforms: row.supportedPlatforms,
    hasApk: Boolean(row.apkFile),
    apkFileName: row.apkFileName ?? null,
    apkFileSize: row.apkFileSize ?? null,
    createdAt: row.createdAt,
  };
}

function toAdminSettings(row: typeof storeSettings.$inferSelect) {
  return {
    ...toPublicSettings(row),
    accessPassword: row.accessPassword,
  };
}

function toCustomerOrder(
  order: typeof orders.$inferSelect,
  product?: typeof products.$inferSelect | null,
  accessPassword?: string | null
) {
  const isApproved = order.status === 'approved';
  return {
    id: order.id,
    orderCode: order.orderCode,
    productId: order.productId,
    productName: order.productNameSnapshot,
    productThumbnail: product?.thumbnailUrl ?? null,
    productCategory: product?.category ?? null,
    amountInr: order.amountInr,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    upiReference: order.upiReference,
    hasScreenshot: Boolean(order.screenshotFile),
    whatsappSent: order.whatsappSent,
    status: order.status,
    adminNote: order.adminNote,
    licenseKey: isApproved ? order.licenseKey : null,
    accessPassword: isApproved ? accessPassword || 'MSTXZALORN' : null,
    accessUrl: isApproved ? product?.accessUrl ?? null : null,
    accessInstructions: isApproved ? product?.accessInstructions ?? null : null,
    hasPrivatePackage: isApproved && Boolean(product?.privatePackageFile),
    hasApk: isApproved && Boolean(product?.apkFile),
    apkFileName: isApproved ? product?.apkFileName ?? null : null,
    apkFileSize: isApproved ? product?.apkFileSize ?? null : null,
    reviewedAt: order.reviewedAt,
    createdAt: order.createdAt,
  };
}

function generateOrderCode(): string {
  const now = new Date();
  const ym = `${String(now.getUTCFullYear()).slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}`;
  const rand = crypto.randomInt(1000, 9999);
  return `FFP-${ym}-${rand}`;
}

function generateLicenseKey(): string {
  const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FFP-${seg()}-${seg()}-${seg()}`;
}

function sanitizeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'panel'}-${crypto.randomBytes(2).toString('hex')}`;
}

function isSafeMediaUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getEnvAdminCredentials(): { email: string; password: string } | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = (
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_PASSCODE ||
    ''
  ).trim();
  if (email && password) {
    return { email, password };
  }
  return null;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  ensureStorageDirs();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Ensure DB seed runs once lazily on API requests
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeeded();
      next();
    } catch (err) {
      console.error('Database initialization error:', err);
      res.status(503).json({ error: 'Store database is temporarily unavailable.' });
    }
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public uploaded assets (thumbnails, screenshots, custom QR uploaded by admin)
  app.get('/api/uploads/public/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const resolved = safeResolveInside(PUBLIC_UPLOADS_DIR, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Public Store Bootstrap
  app.get('/api/store/public', async (_req: Request, res: Response) => {
    try {
      const [settingsRow] = await db.select().from(storeSettings).limit(1);
      const productRows = await db
        .select()
        .from(products)
        .orderBy(desc(products.isFeatured), desc(products.createdAt));

      const announcementRows = await db
        .select()
        .from(notifications)
        .where(isNull(notifications.userId))
        .orderBy(desc(notifications.createdAt))
        .limit(10);

      res.json({
        settings: settingsRow ? toPublicSettings(settingsRow) : null,
        products: productRows.map(toPublicProduct),
        announcements: announcementRows,
      });
    } catch (error) {
      console.error('Failed to load public store:', error);
      res.status(500).json({ error: 'Failed to load store data.' });
    }
  });

  // Public Products List
  app.get('/api/products', async (req: Request, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(products)
        .orderBy(desc(products.isFeatured), desc(products.createdAt));

      let filtered = rows.map(toPublicProduct);

      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const availability =
        typeof req.query.availability === 'string'
          ? req.query.availability.trim()
          : '';
      const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : '';

      if (q) {
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        );
      }
      if (category && category !== 'All') {
        filtered = filtered.filter((p) => p.category === category);
      }
      if (availability && availability !== 'all') {
        filtered = filtered.filter((p) => p.availability === availability);
      }

      if (sort === 'price_asc') {
        filtered.sort((a, b) => a.priceInr - b.priceInr);
      } else if (sort === 'price_desc') {
        filtered.sort((a, b) => b.priceInr - a.priceInr);
      } else if (sort === 'latest') {
        filtered.sort((a, b) => Number(b.isLatest) - Number(a.isLatest));
      }

      res.json({ products: filtered });
    } catch (error) {
      console.error('Failed to query products:', error);
      res.status(500).json({ error: 'Failed to load products.' });
    }
  });

  // Public Single Product Details (no private delivery fields!)
  app.get('/api/products/:idOrSlug', async (req: Request, res: Response) => {
    try {
      const param = String(req.params.idOrSlug || '');
      const numericId = Number(param);
      const rows =
        Number.isInteger(numericId) && numericId > 0
          ? await db.select().from(products).where(eq(products.id, numericId)).limit(1)
          : await db.select().from(products).where(eq(products.slug, param)).limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'Panel not found.' });
        return;
      }
      res.json({ product: toPublicProduct(rows[0]) });
    } catch (error) {
      console.error('Failed to load product detail:', error);
      res.status(500).json({ error: 'Failed to load product detail.' });
    }
  });

  // Current Authenticated Customer Profile
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const userNotifs = await db
        .select()
        .from(notifications)
        .where(
          or(eq(notifications.userId, dbUser.id), isNull(notifications.userId))
        )
        .orderBy(desc(notifications.createdAt))
        .limit(20);

      res.json({
        user: {
          id: dbUser.id,
          uid: dbUser.uid,
          email: dbUser.email,
          displayName: dbUser.displayName,
          photoUrl: dbUser.photoUrl,
          phone: dbUser.phone,
          ign: dbUser.ign,
          role: dbUser.role,
        },
        notifications: userNotifs,
      });
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      res.status(500).json({ error: 'Failed to load account profile.' });
    }
  });

  // Update Customer Profile
  app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const displayName =
        typeof req.body.displayName === 'string'
          ? req.body.displayName.trim().slice(0, 80)
          : dbUser.displayName;
      const phone =
        typeof req.body.phone === 'string'
          ? req.body.phone.trim().slice(0, 24)
          : dbUser.phone;
      const ign =
        typeof req.body.ign === 'string'
          ? req.body.ign.trim().slice(0, 48)
          : dbUser.ign;

      const [updated] = await db
        .update(users)
        .set({ displayName, phone, ign })
        .where(eq(users.id, dbUser.id))
        .returning();

      res.json({ user: updated });
    } catch (error) {
      console.error('Failed to update profile:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  // Notifications
  app.get('/api/notifications', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser?.id;
      const rows = userId
        ? await db
            .select()
            .from(notifications)
            .where(or(eq(notifications.userId, userId), isNull(notifications.userId)))
            .orderBy(desc(notifications.createdAt))
            .limit(25)
        : await db
            .select()
            .from(notifications)
            .where(isNull(notifications.userId))
            .orderBy(desc(notifications.createdAt))
            .limit(15);

      res.json({ notifications: rows });
    } catch (error) {
      console.error('Failed to load notifications:', error);
      res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.patch(
    '/api/notifications/:id/read',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const notifId = Number(req.params.id);
        if (!Number.isInteger(notifId) || notifId <= 0) {
          res.status(400).json({ error: 'Invalid notification ID.' });
          return;
        }
        const [existing] = await db
          .select()
          .from(notifications)
          .where(eq(notifications.id, notifId))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Notification not found.' });
          return;
        }
        if (existing.userId !== null && existing.userId !== req.dbUser!.id) {
          res.status(403).json({ error: 'Forbidden.' });
          return;
        }
        const [updated] = await db
          .update(notifications)
          .set({ isRead: true })
          .where(eq(notifications.id, notifId))
          .returning();

        res.json({ notification: updated });
      } catch (error) {
        console.error('Failed to mark notification read:', error);
        res.status(500).json({ error: 'Failed to update notification.' });
      }
    }
  );

  // Create Pending Order (Always starts as 'pending')
  app.post('/api/orders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const productId = Number(req.body.productId);
      const customerName =
        typeof req.body.customerName === 'string'
          ? req.body.customerName.trim().slice(0, 80)
          : '';
      const customerPhone =
        typeof req.body.customerPhone === 'string'
          ? req.body.customerPhone.trim().slice(0, 24)
          : '';
      const customerEmail =
        typeof req.body.customerEmail === 'string' && req.body.customerEmail.trim()
          ? req.body.customerEmail.trim().slice(0, 120)
          : '';

      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Valid product selection is required.' });
        return;
      }
      if (!customerName || customerPhone.length < 7) {
        res.status(400).json({ error: 'Name and valid WhatsApp phone number are required.' });
        return;
      }

      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!product) {
        res.status(404).json({ error: 'Selected panel does not exist.' });
        return;
      }
      if (product.availability === 'out_of_stock') {
        res.status(400).json({ error: 'This panel is currently unavailable.' });
        return;
      }

      const orderCode = generateOrderCode();

      const [created] = await db
        .insert(orders)
        .values({
          orderCode,
          userId: dbUser.id,
          productId: product.id,
          productNameSnapshot: product.name,
          amountInr: product.priceInr,
          customerName,
          customerPhone,
          customerEmail,
          status: 'pending',
          whatsappSent: false,
        })
        .returning();

      // Save customer phone to user profile if empty
      if (!dbUser.phone) {
        await db
          .update(users)
          .set({ phone: customerPhone, displayName: dbUser.displayName || customerName })
          .where(eq(users.id, dbUser.id));
      }

      await db.insert(notifications).values({
        userId: dbUser.id,
        title: `Order ${orderCode} Created`,
        message: `Your order for ${product.name} (INR ${product.priceInr}) is Pending. Complete UPI payment and submit your screenshot for manual verification.`,
        type: 'info',
      });

      res.status(201).json({ order: toCustomerOrder(created, product) });
    } catch (error) {
      console.error('Failed to create order:', error);
      res.status(500).json({ error: 'Could not create order. Please try again.' });
    }
  });

  // Customer's Own Orders Only
  app.get('/api/orders/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const [settingsRow] = await db
        .select({ accessPassword: storeSettings.accessPassword })
        .from(storeSettings)
        .limit(1);
      const rows = await db
        .select({
          order: orders,
          product: products,
        })
        .from(orders)
        .leftJoin(products, eq(orders.productId, products.id))
        .where(eq(orders.userId, dbUser.id))
        .orderBy(desc(orders.createdAt));

      const statusRank: Record<string, number> = {
        approved: 0,
        pending: 1,
        rejected: 2,
      };
      const sortedRows = [...rows].sort((a, b) => {
        const rankDiff =
          (statusRank[a.order.status] ?? 3) - (statusRank[b.order.status] ?? 3);
        if (rankDiff !== 0) return rankDiff;
        const aTime = new Date(a.order.reviewedAt || a.order.createdAt).getTime();
        const bTime = new Date(b.order.reviewedAt || b.order.createdAt).getTime();
        return bTime - aTime;
      });

      res.json({
        orders: sortedRows.map((r) =>
          toCustomerOrder(r.order, r.product, settingsRow?.accessPassword)
        ),
      });
    } catch (error) {
      console.error('Failed to load customer orders:', error);
      res.status(500).json({ error: 'Failed to load your orders.' });
    }
  });

  // Submit Payment Screenshot & UTR (Never auto-approves!)
  app.post(
    '/api/orders/:orderCode/screenshot',
    requireAuth,
    uploadMemory.single('screenshot'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = req.dbUser!;
        const orderCode = String(req.params.orderCode || '').trim();
        const upiReference =
          typeof req.body.upiReference === 'string'
            ? req.body.upiReference.trim().slice(0, 64)
            : null;

        const [order] = await db
          .select()
          .from(orders)
          .where(and(eq(orders.orderCode, orderCode), eq(orders.userId, dbUser.id)))
          .limit(1);

        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (order.status === 'approved') {
          res.status(400).json({ error: 'Approved orders cannot be modified.' });
          return;
        }

        let savedFileName = order.screenshotFile;
        if (req.file) {
          const ext = detectImageExtension(req.file.buffer);
          if (!ext) {
            res.status(400).json({
              error: 'Unsupported file format. Upload a valid PNG, JPG, or WEBP screenshot.',
            });
            return;
          }
          ensureStorageDirs();
          const newFilename = `${order.orderCode}-${crypto.randomBytes(6).toString('hex')}${ext}`;
          const targetPath = safeResolveInside(PRIVATE_SCREENSHOTS_DIR, newFilename);
          if (!targetPath) {
            res.status(400).json({ error: 'Invalid screenshot filename.' });
            return;
          }
          fs.writeFileSync(targetPath, req.file.buffer);
          savedFileName = newFilename;
        } else if (!upiReference) {
          res.status(400).json({
            error: 'Please attach a payment screenshot or enter a UPI transaction ID.',
          });
          return;
        }

        const [updated] = await db
          .update(orders)
          .set({
            screenshotFile: savedFileName,
            upiReference: upiReference || order.upiReference,
            status: 'pending',
          })
          .where(eq(orders.id, order.id))
          .returning();

        const [product] = await db
          .select()
          .from(products)
          .where(eq(products.id, updated.productId))
          .limit(1);

        res.json({ order: toCustomerOrder(updated, product) });
      } catch (error) {
        console.error('Screenshot upload error:', error);
        res.status(500).json({ error: 'Failed to save payment proof.' });
      }
    }
  );

  // Mark WhatsApp proof message opened
  app.post(
    '/api/orders/:orderCode/whatsapp-confirm',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = req.dbUser!;
        const orderCode = String(req.params.orderCode || '').trim();
        const [updated] = await db
          .update(orders)
          .set({ whatsappSent: true })
          .where(and(eq(orders.orderCode, orderCode), eq(orders.userId, dbUser.id)))
          .returning();

        if (!updated) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        res.json({ ok: true, whatsappSent: updated.whatsappSent });
      } catch (error) {
        console.error('Failed to mark WhatsApp confirmation:', error);
        res.status(500).json({ error: 'Failed to update order.' });
      }
    }
  );

  // Strict Approved-Only Access Endpoint
  app.get(
    '/api/orders/:orderCode/access',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = req.dbUser!;
        const orderCode = String(req.params.orderCode || '').trim();
        const rows = await db
          .select({ order: orders, product: products })
          .from(orders)
          .leftJoin(products, eq(orders.productId, products.id))
          .where(and(eq(orders.orderCode, orderCode), eq(orders.userId, dbUser.id)))
          .limit(1);

        if (rows.length === 0) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const { order, product } = rows[0];
        if (order.status !== 'approved') {
          res.status(403).json({
            error:
              'Access locked. Panel access is unlocked only after manual admin payment approval.',
          });
          return;
        }

        const [settingsRow] = await db
          .select({ accessPassword: storeSettings.accessPassword })
          .from(storeSettings)
          .limit(1);

        res.json({
          orderCode: order.orderCode,
          licenseKey: order.licenseKey,
          accessPassword: settingsRow?.accessPassword || 'MSTXZALORN',
          accessUrl: product?.accessUrl ?? null,
          accessInstructions: product?.accessInstructions ?? null,
          hasPrivatePackage: Boolean(product?.privatePackageFile),
        });
      } catch (error) {
        console.error('Access lookup error:', error);
        res.status(500).json({ error: 'Failed to verify panel access.' });
      }
    }
  );

  // Private Deliverable Download (Strictly Approved Customers Only)
  app.get(
    '/api/private/deliverables/:orderCode',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = req.dbUser!;
        const orderCode = String(req.params.orderCode || '').trim();
        const rows = await db
          .select({ order: orders, product: products })
          .from(orders)
          .leftJoin(products, eq(orders.productId, products.id))
          .where(and(eq(orders.orderCode, orderCode), eq(orders.userId, dbUser.id)))
          .limit(1);

        if (rows.length === 0) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const { order, product } = rows[0];
        if (order.status !== 'approved') {
          res.status(403).json({
            error: 'Payment verification pending or rejected. Access denied.',
          });
          return;
        }

        const [settingsRow] = await db
          .select({ accessPassword: storeSettings.accessPassword })
          .from(storeSettings)
          .limit(1);

        const personalizedBundle = {
          orderCode: order.orderCode,
          licensedTo: order.customerName,
          email: order.customerEmail,
          licenseKey: order.licenseKey,
          accessPassword: settingsRow?.accessPassword || 'MSTXZALORN',
          productName: order.productNameSnapshot,
          portalUrl: product?.accessUrl ?? '',
          accessInstructions: product?.accessInstructions ?? '',
          approvedAt: order.reviewedAt,
          presetConfig: (() => {
            if (product?.privatePackageFile) {
              const filePath = safeResolveInside(
                PRIVATE_DELIVERABLES_DIR,
                product.privatePackageFile
              );
              if (filePath && fs.existsSync(filePath)) {
                try {
                  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
                } catch {
                  return null;
                }
              }
            }
            return null;
          })(),
        };

        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${order.orderCode}-panel-access-kit.json"`
        );
        res.setHeader('Content-Type', 'application/json');
        res.send(JSON.stringify(personalizedBundle, null, 2));
      } catch (error) {
        console.error('Private deliverable error:', error);
        res.status(500).json({ error: 'Failed to download panel access package.' });
      }
    }
  );

  // Private APK Download (Strictly Approved Customers Only)
  app.get(
    '/api/private/apk/:orderCode',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = req.dbUser!;
        const orderCode = String(req.params.orderCode || '').trim();
        const rows = await db
          .select({ order: orders, product: products })
          .from(orders)
          .leftJoin(products, eq(orders.productId, products.id))
          .where(and(eq(orders.orderCode, orderCode), eq(orders.userId, dbUser.id)))
          .limit(1);

        if (rows.length === 0) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const { order, product } = rows[0];
        if (order.status !== 'approved') {
          res.status(403).json({
            error: 'Payment verification pending or rejected. APK access denied.',
          });
          return;
        }

        if (!product?.apkFile) {
          res.status(404).json({ error: 'No APK package attached to this panel.' });
          return;
        }

        const resolved = safeResolveInside(PRIVATE_APKS_DIR, product.apkFile);
        if (!resolved || !fs.existsSync(resolved)) {
          res.status(404).json({ error: 'APK file not found on server.' });
          return;
        }

        const safeDownloadName = (product.apkFileName || `${product.slug}.apk`).replace(
          /[^a-zA-Z0-9._-]/g,
          '_'
        );
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.sendFile(resolved);
      } catch (error) {
        console.error('Private APK download error:', error);
        res.status(500).json({ error: 'Failed to download APK package.' });
      }
    }
  );

  // Private Payment Screenshot Stream (Owner OR Admin Only)
  app.get(
    '/api/private/screenshots/:orderCode',
    optionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const orderCode = String(req.params.orderCode || '').trim();
        const isAdmin = Boolean(req.isPasscodeAdmin);

        if (!isAdmin && !req.dbUser) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }

        const [order] = await db
          .select()
          .from(orders)
          .where(eq(orders.orderCode, orderCode))
          .limit(1);

        if (!order || !order.screenshotFile) {
          res.status(404).json({ error: 'Screenshot not found.' });
          return;
        }

        if (!isAdmin && order.userId !== req.dbUser!.id) {
          res.status(403).json({ error: 'Forbidden.' });
          return;
        }

        const resolved = safeResolveInside(
          PRIVATE_SCREENSHOTS_DIR,
          order.screenshotFile
        );
        if (!resolved || !fs.existsSync(resolved)) {
          res.status(404).json({ error: 'Screenshot file missing.' });
          return;
        }

        res.setHeader('Cache-Control', 'private, no-store');
        res.sendFile(resolved);
      } catch (error) {
        console.error('Private screenshot read error:', error);
        res.status(500).json({ error: 'Failed to load payment screenshot.' });
      }
    }
  );

  // Admin Authentication Status & Strict Email + Password Claim/Verify
  app.get(
    '/api/admin/auth/status',
    optionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const [settingsRow] = await db.select().from(storeSettings).limit(1);
        const envCreds = getEnvAdminCredentials();
        const isEnvConfigured = Boolean(envCreds);
        const isClaimed = Boolean(
          settingsRow?.adminEmail && settingsRow?.adminPasscodeHash
        );
        const isCurrentAdmin = Boolean(req.isPasscodeAdmin);

        res.json({
          isEnvConfigured,
          isClaimed,
          isCurrentAdmin,
        });
      } catch (error) {
        console.error('Admin auth status error:', error);
        res.status(500).json({ error: 'Failed to check admin auth status.' });
      }
    }
  );

  app.post('/api/admin/auth/claim', async (req: Request, res: Response) => {
    try {
      const email =
        typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const rawPassword =
        typeof req.body.password === 'string'
          ? req.body.password.trim()
          : typeof req.body.passcode === 'string'
          ? req.body.passcode.trim()
          : '';

      if (!email || !isValidEmail(email)) {
        res.status(400).json({
          error: 'Please enter a valid admin email address.',
        });
        return;
      }
      if (rawPassword.length < 6) {
        res.status(400).json({
          error: 'Admin password must be at least 6 characters long.',
        });
        return;
      }

      if (getEnvAdminCredentials()) {
        res.status(403).json({
          error: 'Admin email and password are managed via server environment configuration.',
        });
        return;
      }

      const [settingsRow] = await db.select().from(storeSettings).limit(1);
      if (!settingsRow) {
        res.status(500).json({ error: 'Store settings not initialized.' });
        return;
      }
      if (settingsRow.adminEmail && settingsRow.adminPasscodeHash) {
        res.status(409).json({
          error: 'Admin account has already been set up. Please sign in with your email and password.',
        });
        return;
      }

      const hashed = hashPasscode(rawPassword);
      await db
        .update(storeSettings)
        .set({
          adminEmail: email,
          adminPasscodeHash: hashed,
          updatedAt: new Date(),
        })
        .where(eq(storeSettings.id, settingsRow.id));

      const adminToken = signAdminToken(email);
      res.json({ adminToken, adminEmail: email });
    } catch (error) {
      console.error('Admin credential claim failed:', error);
      res.status(500).json({ error: 'Failed to set up admin login.' });
    }
  });

  app.post('/api/admin/auth/verify', async (req: Request, res: Response) => {
    try {
      const email =
        typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const rawPassword =
        typeof req.body.password === 'string'
          ? req.body.password.trim()
          : typeof req.body.passcode === 'string'
          ? req.body.passcode.trim()
          : '';

      if (!email || !rawPassword) {
        res.status(400).json({ error: 'Admin email and password are both required.' });
        return;
      }

      const envCreds = getEnvAdminCredentials();
      if (envCreds) {
        const emailOk = timingSafeStringEqual(email, envCreds.email);
        const passOk = timingSafeStringEqual(rawPassword, envCreds.password);
        if (!emailOk || !passOk) {
          res.status(401).json({ error: 'Invalid admin email or password.' });
          return;
        }
        res.json({ adminToken: signAdminToken(envCreds.email), adminEmail: envCreds.email });
        return;
      }

      const [settingsRow] = await db.select().from(storeSettings).limit(1);
      if (!settingsRow?.adminEmail || !settingsRow?.adminPasscodeHash) {
        res.status(400).json({
          error: 'No admin email and password configured yet. Please complete first-run setup.',
        });
        return;
      }

      const expectedEmail = settingsRow.adminEmail.trim().toLowerCase();
      const emailMatches = timingSafeStringEqual(email, expectedEmail);
      const passwordMatches = verifyPasscodeHash(rawPassword, settingsRow.adminPasscodeHash);

      if (!emailMatches || !passwordMatches) {
        res.status(401).json({ error: 'Invalid admin email or password.' });
        return;
      }

      res.json({
        adminToken: signAdminToken(expectedEmail),
        adminEmail: expectedEmail,
      });
    } catch (error) {
      console.error('Admin login verify failed:', error);
      res.status(500).json({ error: 'Failed to verify admin credentials.' });
    }
  });

  app.put(
    '/api/admin/auth/credentials',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        if (getEnvAdminCredentials()) {
          res.status(403).json({
            error: 'Admin credentials are managed via server environment variables.',
          });
          return;
        }

        const currentPassword =
          typeof req.body.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
        const newEmail =
          typeof req.body.newEmail === 'string' ? req.body.newEmail.trim().toLowerCase() : '';
        const newPassword =
          typeof req.body.newPassword === 'string' ? req.body.newPassword.trim() : '';

        if (!currentPassword) {
          res.status(400).json({ error: 'Current admin password is required.' });
          return;
        }
        if (!newEmail || !isValidEmail(newEmail)) {
          res.status(400).json({ error: 'Please provide a valid admin email address.' });
          return;
        }
        if (newPassword && newPassword.length < 6) {
          res.status(400).json({ error: 'New password must be at least 6 characters long.' });
          return;
        }

        const [settingsRow] = await db.select().from(storeSettings).limit(1);
        if (!settingsRow?.adminPasscodeHash) {
          res.status(400).json({ error: 'Admin credentials not initialized.' });
          return;
        }

        if (!verifyPasscodeHash(currentPassword, settingsRow.adminPasscodeHash)) {
          res.status(401).json({ error: 'Current password is incorrect.' });
          return;
        }

        const nextHash = newPassword
          ? hashPasscode(newPassword)
          : settingsRow.adminPasscodeHash;

        await db
          .update(storeSettings)
          .set({
            adminEmail: newEmail,
            adminPasscodeHash: nextHash,
            updatedAt: new Date(),
          })
          .where(eq(storeSettings.id, settingsRow.id));

        const adminToken = signAdminToken(newEmail);
        res.json({ adminToken, adminEmail: newEmail });
      } catch (error) {
        console.error('Failed to update admin credentials:', error);
        res.status(500).json({ error: 'Failed to update admin login credentials.' });
      }
    }
  );

  // Admin Dashboard Full Data
  app.get('/api/admin/dashboard', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [settingsRow] = await db.select().from(storeSettings).limit(1);
      const envCreds = getEnvAdminCredentials();
      const productRows = await db
        .select()
        .from(products)
        .orderBy(desc(products.createdAt));
      const orderRows = await db
        .select({ order: orders, product: products })
        .from(orders)
        .leftJoin(products, eq(orders.productId, products.id))
        .orderBy(desc(orders.createdAt));
      const customerRows = await db
        .select()
        .from(users)
        .orderBy(desc(users.createdAt));

      let totalRevenueInr = 0;
      let pendingCount = 0;
      let approvedCount = 0;
      let rejectedCount = 0;

      const customerStats = new Map<
        number,
        { orderCount: number; approvedSpentInr: number }
      >();

      const formattedOrders = orderRows.map(({ order, product }) => {
        if (order.status === 'approved') {
          approvedCount += 1;
          totalRevenueInr += order.amountInr;
        } else if (order.status === 'rejected') {
          rejectedCount += 1;
        } else {
          pendingCount += 1;
        }

        const prev = customerStats.get(order.userId) ?? {
          orderCount: 0,
          approvedSpentInr: 0,
        };
        prev.orderCount += 1;
        if (order.status === 'approved') {
          prev.approvedSpentInr += order.amountInr;
        }
        customerStats.set(order.userId, prev);

        return {
          ...order,
          hasScreenshot: Boolean(order.screenshotFile),
          productThumbnail: product?.thumbnailUrl ?? null,
        };
      });

      const formattedCustomers = customerRows.map((c) => {
        const stats = customerStats.get(c.id) ?? {
          orderCount: 0,
          approvedSpentInr: 0,
        };
        return {
          id: c.id,
          uid: c.uid,
          email: c.email,
          displayName: c.displayName,
          photoUrl: c.photoUrl,
          phone: c.phone,
          ign: c.ign,
          role: c.role,
          createdAt: c.createdAt,
          orderCount: stats.orderCount,
          approvedSpentInr: stats.approvedSpentInr,
        };
      });

      res.json({
        stats: {
          totalRevenueInr,
          pendingCount,
          approvedCount,
          rejectedCount,
          totalOrders: formattedOrders.length,
          totalCustomers: formattedCustomers.length,
          totalProducts: productRows.length,
        },
        settings: settingsRow ? toAdminSettings(settingsRow) : null,
        adminAccount: {
          email: envCreds ? envCreds.email : settingsRow?.adminEmail || '',
          isEnvConfigured: Boolean(envCreds),
        },
        products: productRows,
        orders: formattedOrders,
        customers: formattedCustomers,
      });
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'Failed to load admin dashboard.' });
    }
  });

  // Admin Upload Product Image or Custom QR
  app.post(
    '/api/admin/upload-asset',
    requireAdmin,
    uploadMemory.single('file'),
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Image file is required.' });
          return;
        }
        const ext = detectImageExtension(req.file.buffer);
        if (!ext) {
          res.status(400).json({
            error: 'Invalid image format. Only PNG, JPG, and WEBP are supported.',
          });
          return;
        }
        ensureStorageDirs();
        const filename = `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
        const target = safeResolveInside(PUBLIC_UPLOADS_DIR, filename);
        if (!target) {
          res.status(400).json({ error: 'Invalid asset path.' });
          return;
        }
        fs.writeFileSync(target, req.file.buffer);
        res.status(201).json({ url: `/api/uploads/public/${filename}` });
      } catch (error) {
        console.error('Asset upload error:', error);
        res.status(500).json({ error: 'Failed to upload asset.' });
      }
    }
  );

  // Admin Upload APK Utility Package
  app.post(
    '/api/admin/upload-apk',
    requireAdmin,
    uploadApkMemory.single('file'),
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'APK file is required.' });
          return;
        }
        const originalName = path.basename(req.file.originalname || 'utility.apk');
        if (!originalName.toLowerCase().endsWith('.apk')) {
          res.status(400).json({ error: 'Only .apk Android package files are allowed.' });
          return;
        }
        if (!isZipApkBuffer(req.file.buffer)) {
          res.status(400).json({
            error: 'Invalid APK archive signature. Please upload a valid compiled APK file.',
          });
          return;
        }

        ensureStorageDirs();
        const safeBase = originalName
          .replace(/\.apk$/i, '')
          .replace(/[^a-zA-Z0-9._-]/g, '-')
          .slice(0, 48);
        const storedFilename = `${safeBase || 'panel'}-${Date.now()}-${crypto
          .randomBytes(3)
          .toString('hex')}.apk`;
        const target = safeResolveInside(PRIVATE_APKS_DIR, storedFilename);
        if (!target) {
          res.status(400).json({ error: 'Invalid APK path.' });
          return;
        }

        fs.writeFileSync(target, req.file.buffer);
        res.status(201).json({
          apkFile: storedFilename,
          apkFileName: originalName,
          apkFileSize: req.file.buffer.length,
        });
      } catch (error) {
        console.error('APK upload error:', error);
        res.status(500).json({ error: 'Failed to upload APK package.' });
      }
    }
  );

  // Admin List All Uploaded Files (APKs + Public Thumbnails/Screenshots)
  app.get('/api/admin/files', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      ensureStorageDirs();
      const allProducts = await db.select().from(products);

      const apkFiles = fs
        .readdirSync(PRIVATE_APKS_DIR)
        .filter((f) => f.toLowerCase().endsWith('.apk'))
        .map((filename) => {
          const full = safeResolveInside(PRIVATE_APKS_DIR, filename)!;
          const stat = fs.statSync(full);
          const linked = allProducts
            .filter((p) => p.apkFile === filename)
            .map((p) => ({ id: p.id, name: p.name }));
          return {
            filename,
            type: 'apk' as const,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
            linkedProducts: linked,
          };
        });

      const publicFiles = fs
        .readdirSync(PUBLIC_UPLOADS_DIR)
        .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
        .map((filename) => {
          const full = safeResolveInside(PUBLIC_UPLOADS_DIR, filename)!;
          const stat = fs.statSync(full);
          const url = `/api/uploads/public/${filename}`;
          const linked = allProducts
            .filter(
              (p) => p.thumbnailUrl === url || (p.screenshots || []).includes(url)
            )
            .map((p) => ({ id: p.id, name: p.name }));
          return {
            filename,
            type: 'public' as const,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
            url,
            linkedProducts: linked,
          };
        });

      const files = [...apkFiles, ...publicFiles].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );

      res.json({ files });
    } catch (error) {
      console.error('List admin files error:', error);
      res.status(500).json({ error: 'Failed to list uploaded files.' });
    }
  });

  // Admin Test-Download Uploaded APK
  app.get(
    '/api/admin/files/apk/:filename',
    requireAdmin,
    (req: AuthRequest, res: Response) => {
      const filename = String(req.params.filename || '');
      const resolved = safeResolveInside(PRIVATE_APKS_DIR, filename);
      if (!resolved || !fs.existsSync(resolved)) {
        res.status(404).json({ error: 'APK file not found.' });
        return;
      }
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(resolved);
    }
  );

  // Admin Delete Old Uploaded File (APK or Public Image)
  app.delete(
    '/api/admin/files/:type/:filename',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const type = String(req.params.type || '');
        const filename = String(req.params.filename || '');
        if (type !== 'apk' && type !== 'public') {
          res.status(400).json({ error: 'Invalid file type.' });
          return;
        }

        const baseDir = type === 'apk' ? PRIVATE_APKS_DIR : PUBLIC_UPLOADS_DIR;
        const resolved = safeResolveInside(baseDir, filename);
        if (!resolved || !fs.existsSync(resolved)) {
          res.status(404).json({ error: 'File not found.' });
          return;
        }

        fs.unlinkSync(resolved);

        // Clean up product references if any product used this file
        if (type === 'apk') {
          await db
            .update(products)
            .set({
              apkFile: null,
              apkFileName: null,
              apkFileSize: null,
              updatedAt: new Date(),
            })
            .where(eq(products.apkFile, filename));
        } else {
          const targetUrl = `/api/uploads/public/${filename}`;
          const affected = await db.select().from(products);
          for (const prod of affected) {
            const nextScreenshots = (prod.screenshots || []).filter(
              (s) => s !== targetUrl
            );
            const needsThumbReset = prod.thumbnailUrl === targetUrl;
            if (needsThumbReset || nextScreenshots.length !== (prod.screenshots || []).length) {
              await db
                .update(products)
                .set({
                  thumbnailUrl: needsThumbReset
                    ? nextScreenshots[0] ||
                      '/src/assets/images/panel_tournament_pro_1796636863592.jpg'
                    : prod.thumbnailUrl,
                  screenshots:
                    nextScreenshots.length > 0
                      ? nextScreenshots
                      : ['/src/assets/images/panel_tournament_pro_1796636863592.jpg'],
                  updatedAt: new Date(),
                })
                .where(eq(products.id, prod.id));
            }
          }
        }

        res.json({ ok: true, filename });
      } catch (error) {
        console.error('Delete file error:', error);
        res.status(500).json({ error: 'Failed to delete file.' });
      }
    }
  );

  // Admin Create Product
  app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      const category =
        typeof req.body.category === 'string'
          ? req.body.category.trim()
          : 'Tournament Panels';
      const shortDescription =
        typeof req.body.shortDescription === 'string'
          ? req.body.shortDescription.trim()
          : '';
      const fullDescription =
        typeof req.body.fullDescription === 'string'
          ? req.body.fullDescription.trim()
          : shortDescription;
      const priceInr = Number(req.body.priceInr);
      const availability = ['in_stock', 'limited', 'out_of_stock'].includes(
        req.body.availability
      )
        ? req.body.availability
        : 'in_stock';
      const isFeatured = Boolean(req.body.isFeatured);
      const isLatest = req.body.isLatest !== undefined ? Boolean(req.body.isLatest) : true;
      const thumbnailUrl =
        typeof req.body.thumbnailUrl === 'string' && isSafeMediaUrl(req.body.thumbnailUrl)
          ? req.body.thumbnailUrl.trim()
          : '/src/assets/images/panel_tournament_pro_1796636863592.jpg';

      const screenshots = Array.isArray(req.body.screenshots)
        ? req.body.screenshots.filter((s: unknown) => typeof s === 'string' && isSafeMediaUrl(s))
        : [thumbnailUrl];
      const features = Array.isArray(req.body.features)
        ? req.body.features.filter((s: unknown) => typeof s === 'string' && s.trim())
        : [];
      const supportedPlatforms = Array.isArray(req.body.supportedPlatforms)
        ? req.body.supportedPlatforms.filter((s: unknown) => typeof s === 'string' && s.trim())
        : ['Android Mobile Web', 'Desktop Browser'];
      const accessInstructions =
        typeof req.body.accessInstructions === 'string' && req.body.accessInstructions.trim()
          ? req.body.accessInstructions.trim()
          : 'Open the portal link below and activate with your issued License Key.';
      const accessUrl =
        typeof req.body.accessUrl === 'string' && isSafeMediaUrl(req.body.accessUrl)
          ? req.body.accessUrl.trim()
          : 'https://portal.ffpanelstore.app';

      const rawApkFile =
        typeof req.body.apkFile === 'string' && req.body.apkFile.trim()
          ? req.body.apkFile.trim()
          : null;
      const validApkPath = rawApkFile
        ? safeResolveInside(PRIVATE_APKS_DIR, rawApkFile)
        : null;
      const apkFile = validApkPath && fs.existsSync(validApkPath) ? rawApkFile : null;
      const apkFileName =
        apkFile && typeof req.body.apkFileName === 'string'
          ? req.body.apkFileName.trim().slice(0, 120)
          : apkFile;
      const apkFileSize =
        apkFile && Number.isFinite(Number(req.body.apkFileSize))
          ? Math.max(0, Math.round(Number(req.body.apkFileSize)))
          : null;

      if (!name || !shortDescription || !Number.isFinite(priceInr) || priceInr < 0) {
        res.status(400).json({
          error: 'Product name, short description, and valid INR price are required.',
        });
        return;
      }

      const [created] = await db
        .insert(products)
        .values({
          slug: sanitizeSlug(name),
          name,
          category,
          shortDescription,
          fullDescription,
          priceInr: Math.round(priceInr),
          availability,
          isFeatured,
          isLatest,
          thumbnailUrl,
          screenshots: screenshots.length > 0 ? screenshots : [thumbnailUrl],
          features,
          supportedPlatforms,
          accessInstructions,
          accessUrl,
          privatePackageFile: 'ff-tourney-pro-kit.json',
          apkFile,
          apkFileName,
          apkFileSize,
        })
        .returning();

      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Create product error:', error);
      res.status(500).json({ error: 'Failed to create product.' });
    }
  });

  // Admin Update Product
  app.put('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const name =
        typeof req.body.name === 'string' && req.body.name.trim()
          ? req.body.name.trim()
          : existing.name;
      const category =
        typeof req.body.category === 'string' && req.body.category.trim()
          ? req.body.category.trim()
          : existing.category;
      const shortDescription =
        typeof req.body.shortDescription === 'string' && req.body.shortDescription.trim()
          ? req.body.shortDescription.trim()
          : existing.shortDescription;
      const fullDescription =
        typeof req.body.fullDescription === 'string' && req.body.fullDescription.trim()
          ? req.body.fullDescription.trim()
          : existing.fullDescription;
      const priceInr =
        req.body.priceInr !== undefined && Number(req.body.priceInr) >= 0
          ? Math.round(Number(req.body.priceInr))
          : existing.priceInr;
      const availability = ['in_stock', 'limited', 'out_of_stock'].includes(
        req.body.availability
      )
        ? req.body.availability
        : existing.availability;
      const isFeatured =
        req.body.isFeatured !== undefined ? Boolean(req.body.isFeatured) : existing.isFeatured;
      const isLatest =
        req.body.isLatest !== undefined ? Boolean(req.body.isLatest) : existing.isLatest;
      const thumbnailUrl =
        typeof req.body.thumbnailUrl === 'string' && isSafeMediaUrl(req.body.thumbnailUrl)
          ? req.body.thumbnailUrl.trim()
          : existing.thumbnailUrl;
      const screenshots = Array.isArray(req.body.screenshots)
        ? req.body.screenshots.filter((s: unknown) => typeof s === 'string' && isSafeMediaUrl(s))
        : existing.screenshots;
      const features = Array.isArray(req.body.features)
        ? req.body.features.filter((s: unknown) => typeof s === 'string' && s.trim())
        : existing.features;
      const supportedPlatforms = Array.isArray(req.body.supportedPlatforms)
        ? req.body.supportedPlatforms.filter((s: unknown) => typeof s === 'string' && s.trim())
        : existing.supportedPlatforms;
      const accessInstructions =
        typeof req.body.accessInstructions === 'string' && req.body.accessInstructions.trim()
          ? req.body.accessInstructions.trim()
          : existing.accessInstructions;
      const accessUrl =
        typeof req.body.accessUrl === 'string' && isSafeMediaUrl(req.body.accessUrl)
          ? req.body.accessUrl.trim()
          : existing.accessUrl;

      let apkFile = existing.apkFile;
      let apkFileName = existing.apkFileName;
      let apkFileSize = existing.apkFileSize;
      if (req.body.apkFile === null || req.body.apkFile === '') {
        apkFile = null;
        apkFileName = null;
        apkFileSize = null;
      } else if (typeof req.body.apkFile === 'string' && req.body.apkFile.trim()) {
        const candidate = req.body.apkFile.trim();
        const resolved = safeResolveInside(PRIVATE_APKS_DIR, candidate);
        if (resolved && fs.existsSync(resolved)) {
          apkFile = candidate;
          apkFileName =
            typeof req.body.apkFileName === 'string'
              ? req.body.apkFileName.trim().slice(0, 120)
              : candidate;
          apkFileSize = Number.isFinite(Number(req.body.apkFileSize))
            ? Math.max(0, Math.round(Number(req.body.apkFileSize)))
            : fs.statSync(resolved).size;
        }
      }

      const [updated] = await db
        .update(products)
        .set({
          name,
          category,
          shortDescription,
          fullDescription,
          priceInr,
          availability,
          isFeatured,
          isLatest,
          thumbnailUrl,
          screenshots,
          features,
          supportedPlatforms,
          accessInstructions,
          accessUrl,
          apkFile,
          apkFileName,
          apkFileSize,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      res.json({ product: updated });
    } catch (error) {
      console.error('Update product error:', error);
        res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  // Admin Delete Product
  app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const existingOrders = await db
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.productId, id))
        .limit(1);

      if (existingOrders.length > 0) {
        res.status(409).json({
          error:
            'This panel has linked customer orders. Mark availability as Out of Stock instead of deleting.',
        });
        return;
      }

      const [deleted] = await db
        .delete(products)
        .where(eq(products.id, id))
        .returning();

      if (!deleted) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      res.json({ ok: true, id: deleted.id });
    } catch (error) {
      console.error('Delete product error:', error);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  // Admin Manual Payment Verification (Approve or Reject)
  app.patch(
    '/api/admin/orders/:id/status',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const orderId = Number(req.params.id);
        const status = req.body.status;
        const adminNote =
          typeof req.body.adminNote === 'string'
            ? req.body.adminNote.trim().slice(0, 300)
            : null;

        if (!Number.isInteger(orderId) || orderId <= 0) {
          res.status(400).json({ error: 'Invalid order ID.' });
          return;
        }
        if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
          res.status(400).json({ error: 'Invalid order status.' });
          return;
        }

        const [existing] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, orderId))
          .limit(1);

        if (!existing) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const licenseKey =
          status === 'approved'
            ? existing.licenseKey || generateLicenseKey()
            : null;

        const [updated] = await db
          .update(orders)
          .set({
            status,
            adminNote,
            licenseKey,
            reviewedAt: status === 'pending' ? null : new Date(),
          })
          .where(eq(orders.id, orderId))
          .returning();

        if (status === 'approved') {
          await db.insert(notifications).values({
            userId: updated.userId,
            title: `Order ${updated.orderCode} Approved`,
            message: `Payment verified! Access to ${updated.productNameSnapshot} is now unlocked in your Customer Dashboard.`,
            type: 'success',
          });
        } else if (status === 'rejected') {
          await db.insert(notifications).values({
            userId: updated.userId,
            title: `Order ${updated.orderCode} Rejected`,
            message:
              adminNote ||
              'Payment could not be verified. Please contact support on WhatsApp with your transaction receipt.',
            type: 'error',
          });
        } else if (status === 'pending' && existing.status === 'approved') {
          await db.insert(notifications).values({
            userId: updated.userId,
            title: `Order ${updated.orderCode} Approval Revoked`,
            message:
              adminNote ||
              'Admin revoked approval for this order. Panel access and password have been locked.',
            type: 'info',
          });
        }

        res.json({ order: updated });
      } catch (error) {
        console.error('Order verification error:', error);
        res.status(500).json({ error: 'Failed to update order status.' });
      }
    }
  );

  // Admin Delete Order (Removes order and its private screenshot)
  app.delete(
    '/api/admin/orders/:id',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const orderId = Number(req.params.id);
        if (!Number.isInteger(orderId) || orderId <= 0) {
          res.status(400).json({ error: 'Invalid order ID.' });
          return;
        }

        const [deleted] = await db
          .delete(orders)
          .where(eq(orders.id, orderId))
          .returning();

        if (!deleted) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        if (deleted.screenshotFile) {
          const screenshotPath = safeResolveInside(
            PRIVATE_SCREENSHOTS_DIR,
            deleted.screenshotFile
          );
          if (screenshotPath && fs.existsSync(screenshotPath)) {
            fs.unlinkSync(screenshotPath);
          }
        }

        res.json({ ok: true, id: deleted.id, orderCode: deleted.orderCode });
      } catch (error) {
        console.error('Delete order error:', error);
        res.status(500).json({ error: 'Failed to delete order.' });
      }
    }
  );

  // Admin Update Customer Record
  app.patch(
    '/api/admin/customers/:id',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const customerId = Number(req.params.id);
        if (!Number.isInteger(customerId) || customerId <= 0) {
          res.status(400).json({ error: 'Invalid customer ID.' });
          return;
        }

        const [existing] = await db
          .select()
          .from(users)
          .where(eq(users.id, customerId))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Customer not found.' });
          return;
        }

        const displayName =
          typeof req.body.displayName === 'string'
            ? req.body.displayName.trim().slice(0, 80)
            : existing.displayName;
        const phone =
          typeof req.body.phone === 'string'
            ? req.body.phone.trim().slice(0, 24)
            : existing.phone;
        const ign =
          typeof req.body.ign === 'string'
            ? req.body.ign.trim().slice(0, 48)
            : existing.ign;
        const role =
          req.body.role === 'admin' || req.body.role === 'customer'
            ? req.body.role
            : existing.role;

        const [updated] = await db
          .update(users)
          .set({ displayName, phone, ign, role })
          .where(eq(users.id, customerId))
          .returning();

        res.json({ customer: updated });
      } catch (error) {
        console.error('Update customer error:', error);
        res.status(500).json({ error: 'Failed to update customer.' });
      }
    }
  );

  // Admin Update Store, WhatsApp & UPI Settings
  app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [existing] = await db.select().from(storeSettings).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Settings record missing.' });
        return;
      }

      const storeName =
        typeof req.body.storeName === 'string' && req.body.storeName.trim()
          ? req.body.storeName.trim().slice(0, 80)
          : existing.storeName;
      const sellerName =
        typeof req.body.sellerName === 'string' ? req.body.sellerName.trim() : existing.sellerName;
      const sellerTitle =
        typeof req.body.sellerTitle === 'string'
          ? req.body.sellerTitle.trim()
          : existing.sellerTitle;
      const sellerBio =
        typeof req.body.sellerBio === 'string' ? req.body.sellerBio.trim() : existing.sellerBio;
      const sellerAvatarUrl =
        typeof req.body.sellerAvatarUrl === 'string' &&
        isSafeMediaUrl(req.body.sellerAvatarUrl)
          ? req.body.sellerAvatarUrl.trim()
          : existing.sellerAvatarUrl;

      let whatsappNumber = existing.whatsappNumber;
      if (typeof req.body.whatsappNumber === 'string') {
        const rawDigits = req.body.whatsappNumber.replace(/[^\d]/g, '');
        if (rawDigits.length < 7) {
          res.status(400).json({
            error: 'Please enter a valid WhatsApp number (at least 7 digits).',
          });
          return;
        }
        whatsappNumber = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
      }

      let supportEmail = existing.supportEmail;
      if (typeof req.body.supportEmail === 'string') {
        const trimmedEmail = req.body.supportEmail.trim();
        if (trimmedEmail && !isValidEmail(trimmedEmail)) {
          res.status(400).json({ error: 'Please enter a valid support email address.' });
          return;
        }
        supportEmail = trimmedEmail;
      }

      const upiId =
        typeof req.body.upiId === 'string' ? req.body.upiId.trim() : existing.upiId;
      const upiMerchantName =
        typeof req.body.upiMerchantName === 'string'
          ? req.body.upiMerchantName.trim()
          : existing.upiMerchantName;

      if (!sellerName || !upiId || !upiMerchantName) {
        res.status(400).json({
          error: 'Seller Name, UPI ID, and UPI Merchant Name are required.',
        });
        return;
      }

      const customQrUrl =
        req.body.customQrUrl === null || req.body.customQrUrl === ''
          ? null
          : typeof req.body.customQrUrl === 'string' &&
            isSafeMediaUrl(req.body.customQrUrl)
          ? req.body.customQrUrl.trim()
          : existing.customQrUrl;

      const accessPassword =
        typeof req.body.accessPassword === 'string' && req.body.accessPassword.trim()
          ? req.body.accessPassword.trim().slice(0, 64)
          : existing.accessPassword;

      const [updated] = await db
        .update(storeSettings)
        .set({
          storeName,
          sellerName,
          sellerTitle,
          sellerBio,
          sellerAvatarUrl,
          whatsappNumber,
          supportEmail,
          upiId,
          upiMerchantName,
          customQrUrl,
          accessPassword,
          updatedAt: new Date(),
        })
        .where(eq(storeSettings.id, existing.id))
        .returning();

      res.json({ settings: toAdminSettings(updated) });
    } catch (error) {
      console.error('Update store settings error:', error);
      res.status(500).json({ error: 'Failed to update store settings.' });
    }
  });

  // Return JSON 404 for unknown API endpoints instead of serving index.html
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend Vite Dev / Production Static Hosting
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FF Panel Store running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
