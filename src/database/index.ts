import Database from '@tauri-apps/plugin-sql';
import { invoke } from '@tauri-apps/api/core';

let db: Database | null = null;

export async function initDatabase(): Promise<Database> {
  if (db) return db;
  
  try {
    // Get database path from Rust (creates directory if needed)
    const dbPath = await invoke<string>('get_database_path');
    console.log('Database path from Rust:', dbPath);
    
    // Connect to SQLite database with the proper path
    console.log('Connecting to database...');
    db = await Database.load(`sqlite:${dbPath}`);
    console.log('Database connected successfully!');
    
    // Run schema if tables don't exist
    await createTables();
    
    return db;
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

export async function getDatabase(): Promise<Database> {
  if (!db) {
    return initDatabase();
  }
  return db;
}

async function createTables(): Promise<void> {
  if (!db) return;
  
  // Check if products table exists (indicator that schema is initialized)
  const result = await db.select<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='products'"
  );
  
  const tablesExist = result.length > 0;
  
  if (tablesExist) {
    console.log('Tables already exist, checking default data...');
  } else {
    console.log('Initializing database schema...');
  }
  
  // Always create tables (IF NOT EXISTS handles duplicates)
  if (!tablesExist) {
  
  // Create all tables
  await db.execute(`
    PRAGMA foreign_keys = ON;
    
    -- Nhóm hàng hóa
    CREATE TABLE IF NOT EXISTS product_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Hàng hóa
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        group_id INTEGER REFERENCES product_groups(id),
        base_unit TEXT NOT NULL,
        default_price REAL DEFAULT 0,
        min_stock REAL DEFAULT 0,
        description TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Đơn vị quy đổi
    CREATE TABLE IF NOT EXISTS product_units (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        unit_name TEXT NOT NULL,
        conversion_rate REAL NOT NULL,
        is_base INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Khách hàng
    CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        province TEXT,
        district TEXT,
        ward TEXT,
        customer_group TEXT,
        tax_code TEXT,
        opening_balance REAL DEFAULT 0,
        credit_limit REAL DEFAULT 0,
        payment_term_days INTEGER DEFAULT 0,
        notes TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Giá bán theo khách hàng
    CREATE TABLE IF NOT EXISTS customer_prices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        price REAL NOT NULL,
        effective_date DATE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(customer_id, product_id)
    );

    -- Nhà cung cấp
    CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        tax_code TEXT,
        bank_account TEXT,
        bank_name TEXT,
        opening_balance REAL DEFAULT 0,
        contact_person TEXT,
        notes TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Nhà vận chuyển
    CREATE TABLE IF NOT EXISTS carriers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        opening_balance REAL DEFAULT 0,
        notes TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Nhân viên
    CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        position TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Kho hàng
    CREATE TABLE IF NOT EXISTS warehouses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        address TEXT,
        is_default INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Loại chi phí
    CREATE TABLE IF NOT EXISTS expense_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Loại thu khác
    CREATE TABLE IF NOT EXISTS income_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tài khoản ngân hàng
    CREATE TABLE IF NOT EXISTS bank_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_number TEXT NOT NULL,
        account_name TEXT NOT NULL,
        bank_name TEXT NOT NULL,
        branch TEXT,
        opening_balance REAL DEFAULT 0,
        is_default INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Lô hàng
    CREATE TABLE IF NOT EXISTS inventory_lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lot_number TEXT UNIQUE NOT NULL,
        product_id INTEGER NOT NULL REFERENCES products(id),
        warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
        purchase_order_id INTEGER,
        quantity_initial REAL NOT NULL,
        quantity_remaining REAL NOT NULL,
        unit_cost REAL NOT NULL,
        received_date DATE NOT NULL,
        expiry_date DATE,
        supplier_id INTEGER REFERENCES suppliers(id),
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Người dùng
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'STAFF',
        is_active INTEGER DEFAULT 1,
        last_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Cài đặt
    CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT,
        description TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Document sequences
    CREATE TABLE IF NOT EXISTS document_sequences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_type TEXT NOT NULL,
        prefix TEXT NOT NULL,
        current_date TEXT NOT NULL,
        current_number INTEGER DEFAULT 0,
        UNIQUE(doc_type, current_date)
    );

    -- Lịch sử giá
    CREATE TABLE IF NOT EXISTS price_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id),
        price_type TEXT NOT NULL,
        customer_id INTEGER REFERENCES customers(id),
        old_price REAL,
        new_price REAL NOT NULL,
        changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        changed_by INTEGER REFERENCES users(id),
        notes TEXT
    );
  `);
  } // End of CREATE TABLES block

  // Always insert default data (INSERT OR IGNORE handles duplicates)
  console.log('Ensuring default data exists...');
  await db.execute(`
    INSERT OR IGNORE INTO warehouses (code, name, is_default, is_active) 
    VALUES ('KHO01', 'Kho chính', 1, 1);
  `);

  await db.execute(`
    INSERT OR IGNORE INTO expense_types (code, name) VALUES 
    ('DIEN', 'Tiền điện'),
    ('XANG', 'Tiền xăng'),
    ('INTERNET', 'Internet'),
    ('THUE_CH', 'Thuê cửa hàng'),
    ('LUONG', 'Tiền lương'),
    ('VAN_CHUYEN', 'Chi phí vận chuyển'),
    ('TIEP_KHACH', 'Tiếp khách'),
    ('KE_TOAN', 'Thuê kế toán dịch vụ'),
    ('KHAC', 'Chi phí khác');
  `);

  await db.execute(`
    INSERT OR IGNORE INTO income_types (code, name) VALUES 
    ('CHIET_KHAU', 'Chiết khấu từ NCC'),
    ('KHAC', 'Thu khác');
  `);

  await db.execute(`
    INSERT OR IGNORE INTO users (username, password_hash, full_name, role) 
    VALUES ('admin', 'admin123', 'Chủ cửa hàng', 'OWNER');
  `);

  await db.execute(`
    INSERT OR IGNORE INTO settings (key, value, description) VALUES 
    ('company_name', 'Showroom Trường Thịnh', 'Tên cửa hàng'),
    ('company_address', 'Thửa đất số 286, tờ bản đồ số 24', 'Địa chỉ'),
    ('company_phone', '0967398812', 'Số điện thoại'),
    ('currency', 'VND', 'Đơn vị tiền tệ'),
    ('decimal_places', '0', 'Số chữ số thập phân cho tiền'),
    ('quantity_decimal_places', '2', 'Số chữ số thập phân cho số lượng');
  `);

  console.log('Database schema initialized successfully');
}

// Generate document number: XX-YYYYMMDD-XXX
export async function generateDocNumber(docType: string): Promise<string> {
  const db = await getDatabase();
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  
  // Get or create sequence
  const existing = await db.select<{ current_number: number }[]>(
    `SELECT current_number FROM document_sequences 
     WHERE doc_type = ? AND current_date = ?`,
    [docType, today]
  );
  
  let nextNumber = 1;
  
  if (existing.length > 0) {
    nextNumber = existing[0].current_number + 1;
    await db.execute(
      `UPDATE document_sequences SET current_number = ? 
       WHERE doc_type = ? AND current_date = ?`,
      [nextNumber, docType, today]
    );
  } else {
    await db.execute(
      `INSERT INTO document_sequences (doc_type, prefix, current_date, current_number)
       VALUES (?, ?, ?, ?)`,
      [docType, docType, today, nextNumber]
    );
  }
  
  return `${docType}-${today}-${String(nextNumber).padStart(3, '0')}`;
}
