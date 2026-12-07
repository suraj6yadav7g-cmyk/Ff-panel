import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  phone: text('phone'),
  ign: text('ign'),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  shortDescription: text('short_description').notNull(),
  fullDescription: text('full_description').notNull(),
  priceInr: integer('price_inr').notNull(),
  availability: text('availability').notNull().default('in_stock'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isLatest: boolean('is_latest').notNull().default(true),
  thumbnailUrl: text('thumbnail_url').notNull(),
  screenshots: jsonb('screenshots').$type<string[]>().notNull().default([]),
  features: jsonb('features').$type<string[]>().notNull().default([]),
  supportedPlatforms: jsonb('supported_platforms').$type<string[]>().notNull().default([]),
  accessInstructions: text('access_instructions').notNull(),
  accessUrl: text('access_url').notNull(),
  privatePackageFile: text('private_package_file'),
  apkFile: text('apk_file'),
  apkFileName: text('apk_file_name'),
  apkFileSize: integer('apk_file_size'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'restrict' })
    .notNull(),
  productNameSnapshot: text('product_name_snapshot').notNull(),
  amountInr: integer('amount_inr').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').notNull(),
  upiReference: text('upi_reference'),
  screenshotFile: text('screenshot_file'),
  whatsappSent: boolean('whatsapp_sent').notNull().default(false),
  status: text('status').notNull().default('pending'),
  adminNote: text('admin_note'),
  licenseKey: text('license_key'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  id: serial('id').primaryKey(),
  storeName: text('store_name').notNull().default('FF Panel Store'),
  sellerName: text('seller_name').notNull(),
  sellerTitle: text('seller_title').notNull(),
  sellerBio: text('seller_bio').notNull(),
  sellerAvatarUrl: text('seller_avatar_url').notNull(),
  whatsappNumber: text('whatsapp_number').notNull(),
  supportEmail: text('support_email').notNull(),
  upiId: text('upi_id').notNull(),
  upiMerchantName: text('upi_merchant_name').notNull(),
  customQrUrl: text('custom_qr_url'),
  accessPassword: text('access_password').notNull().default('MSTXZALORN'),
  adminEmail: text('admin_email'),
  adminPasscodeHash: text('admin_passcode_hash'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  notifications: many(notifications),
}));

export const productsRelations = relations(products, ({ many }) => ({
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [orders.productId],
    references: [products.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));
