-- ============================================
-- VLXD Management System - Database Schema
-- Version: 1.2
-- Date: 2026-12-23
-- ============================================

-- Enable foreign keys
PRAGMA foreign_keys = ON;

-- ============================================
-- 1. DANH MỤC (Master Data)
-- ============================================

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
    base_unit TEXT NOT NULL, -- Đơn vị cơ bản
    default_price REAL DEFAULT 0, -- Giá bán mặc định
    min_stock REAL DEFAULT 0, -- Tồn kho tối thiểu
    description TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Đơn vị quy đổi
CREATE TABLE IF NOT EXISTS product_units (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    unit_name TEXT NOT NULL, -- VD: Tấn, Bao, Cây
    conversion_rate REAL NOT NULL, -- VD: 1 Tấn = 20 Bao -> rate = 20
    is_base INTEGER DEFAULT 0, -- 1 = đơn vị cơ bản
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
    opening_balance REAL DEFAULT 0, -- Nợ đầu kỳ
    credit_limit REAL DEFAULT 0, -- Hạn mức tín dụng
    payment_term_days INTEGER DEFAULT 0, -- Số ngày được nợ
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
    opening_balance REAL DEFAULT 0, -- Nợ đầu kỳ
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

-- Nhân viên / Sale
CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    position TEXT, -- Chức vụ: Sale, Thủ kho, Kế toán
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
    name TEXT NOT NULL, -- Điện, Xăng, Internet, Thuê cửa hàng...
    description TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Loại thu khác
CREATE TABLE IF NOT EXISTS income_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL, -- Chiết khấu NCC, Thu khác...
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

-- ============================================
-- 2. KHO & LÔ HÀNG
-- ============================================

-- Lô hàng (Inventory Lots)
CREATE TABLE IF NOT EXISTS inventory_lots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lot_number TEXT UNIQUE NOT NULL, -- Mã lô tự sinh
    product_id INTEGER NOT NULL REFERENCES products(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    purchase_order_id INTEGER, -- Link đến đơn mua (nếu có)
    quantity_initial REAL NOT NULL, -- SL ban đầu
    quantity_remaining REAL NOT NULL, -- SL còn lại
    unit_cost REAL NOT NULL, -- Giá vốn/đơn vị
    received_date DATE NOT NULL,
    expiry_date DATE,
    supplier_id INTEGER REFERENCES suppliers(id),
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Nhập xuất kho theo lô
CREATE TABLE IF NOT EXISTS inventory_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lot_id INTEGER NOT NULL REFERENCES inventory_lots(id),
    movement_type TEXT NOT NULL, -- IN, OUT, ADJUST
    quantity REAL NOT NULL,
    reference_type TEXT, -- PURCHASE, SALE, RETURN_SALE, RETURN_PURCHASE, ADJUST, OTHER
    reference_id INTEGER, -- ID của chứng từ liên quan
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 3. MUA HÀNG
-- ============================================

-- Đơn mua hàng
CREATE TABLE IF NOT EXISTS purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT UNIQUE NOT NULL, -- PM-YYYYMMDD-XXX
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    order_date DATE NOT NULL,
    total_amount REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    tax_amount REAL DEFAULT 0,
    final_amount REAL DEFAULT 0,
    paid_amount REAL DEFAULT 0,
    debt_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'DRAFT', -- DRAFT, COMPLETED
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Chi tiết đơn mua
CREATE TABLE IF NOT EXISTS purchase_order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_order_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    lot_id INTEGER REFERENCES inventory_lots(id), -- Lô được tạo
    quantity REAL NOT NULL,
    unit TEXT NOT NULL,
    unit_price REAL NOT NULL,
    discount_percent REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    amount REAL NOT NULL,
    notes TEXT
);

-- Trả hàng mua
CREATE TABLE IF NOT EXISTS purchase_returns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_number TEXT UNIQUE NOT NULL, -- TM-YYYYMMDD-XXX
    purchase_order_id INTEGER REFERENCES purchase_orders(id),
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    return_date DATE NOT NULL,
    total_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'DRAFT',
    reason TEXT,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 4. BÁN HÀNG
-- ============================================

-- Đơn bán hàng
CREATE TABLE IF NOT EXISTS sales_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT UNIQUE NOT NULL, -- PB-YYYYMMDD-XXX
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    employee_id INTEGER REFERENCES employees(id), -- Sale
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    order_date DATE NOT NULL,
    total_amount REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    shipping_amount REAL DEFAULT 0, -- Chi phí vận chuyển
    tax_amount REAL DEFAULT 0,
    final_amount REAL DEFAULT 0,
    paid_amount REAL DEFAULT 0,
    debt_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'DRAFT', -- DRAFT, COMPLETED
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Chi tiết đơn bán (xuất kho đích danh theo lô)
CREATE TABLE IF NOT EXISTS sales_order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sales_order_id INTEGER NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    lot_id INTEGER NOT NULL REFERENCES inventory_lots(id), -- Lô xuất (đích danh)
    quantity REAL NOT NULL,
    unit TEXT NOT NULL,
    unit_price REAL NOT NULL, -- Giá bán
    unit_cost REAL NOT NULL, -- Giá vốn (từ lô)
    discount_percent REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    amount REAL NOT NULL, -- Thành tiền
    profit REAL DEFAULT 0, -- Lợi nhuận = amount - (quantity * unit_cost)
    notes TEXT
);

-- Chi phí vận chuyển (gán vào đơn bán)
CREATE TABLE IF NOT EXISTS sales_order_shipping (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sales_order_id INTEGER NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
    carrier_id INTEGER NOT NULL REFERENCES carriers(id),
    amount REAL NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Trả hàng bán (tạo lô mới)
CREATE TABLE IF NOT EXISTS sales_returns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_number TEXT UNIQUE NOT NULL, -- TB-YYYYMMDD-XXX
    sales_order_id INTEGER NOT NULL REFERENCES sales_orders(id),
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    return_date DATE NOT NULL,
    total_amount REAL DEFAULT 0,
    new_lot_id INTEGER REFERENCES inventory_lots(id), -- Lô mới được tạo
    status TEXT DEFAULT 'DRAFT',
    reason TEXT,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 5. CÔNG NỢ & THANH TOÁN
-- ============================================

-- Công nợ phải thu (Khách hàng)
CREATE TABLE IF NOT EXISTS receivables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    reference_type TEXT NOT NULL, -- SALE, RETURN
    reference_id INTEGER NOT NULL,
    reference_number TEXT,
    transaction_date DATE NOT NULL,
    amount REAL NOT NULL, -- Số tiền (+ = nợ, - = giảm nợ)
    balance REAL NOT NULL, -- Số dư sau giao dịch
    due_date DATE,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Công nợ phải trả (NCC + NVC)
CREATE TABLE IF NOT EXISTS payables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    partner_type TEXT NOT NULL, -- SUPPLIER, CARRIER
    partner_id INTEGER NOT NULL,
    reference_type TEXT NOT NULL, -- PURCHASE, SHIPPING, RETURN
    reference_id INTEGER NOT NULL,
    reference_number TEXT,
    transaction_date DATE NOT NULL,
    amount REAL NOT NULL,
    balance REAL NOT NULL,
    due_date DATE,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Phiếu thu
CREATE TABLE IF NOT EXISTS receipts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_number TEXT UNIQUE NOT NULL, -- PT-YYYYMMDD-XXX
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    receipt_date DATE NOT NULL,
    amount REAL NOT NULL,
    payment_method TEXT DEFAULT 'CASH', -- CASH, BANK
    bank_account_id INTEGER REFERENCES bank_accounts(id),
    reference_orders TEXT, -- JSON array of order IDs
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Phiếu chi
CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_number TEXT UNIQUE NOT NULL, -- PC-YYYYMMDD-XXX
    partner_type TEXT NOT NULL, -- SUPPLIER, CARRIER
    partner_id INTEGER NOT NULL,
    payment_date DATE NOT NULL,
    amount REAL NOT NULL,
    payment_method TEXT DEFAULT 'CASH',
    bank_account_id INTEGER REFERENCES bank_accounts(id),
    reference_orders TEXT,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 6. QUỸ TIỀN
-- ============================================

-- Giao dịch tiền mặt
CREATE TABLE IF NOT EXISTS cash_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_type TEXT NOT NULL, -- IN, OUT
    transaction_date DATE NOT NULL,
    amount REAL NOT NULL,
    balance REAL NOT NULL, -- Số dư sau giao dịch
    reference_type TEXT, -- RECEIPT, PAYMENT, EXPENSE, OTHER_INCOME, TRANSFER
    reference_id INTEGER,
    description TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Giao dịch ngân hàng
CREATE TABLE IF NOT EXISTS bank_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_account_id INTEGER NOT NULL REFERENCES bank_accounts(id),
    transaction_type TEXT NOT NULL, -- IN, OUT
    transaction_date DATE NOT NULL,
    amount REAL NOT NULL,
    balance REAL NOT NULL,
    reference_type TEXT,
    reference_id INTEGER,
    description TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Chuyển tiền giữa quỹ
CREATE TABLE IF NOT EXISTS fund_transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transfer_date DATE NOT NULL,
    from_type TEXT NOT NULL, -- CASH, BANK
    from_bank_id INTEGER REFERENCES bank_accounts(id),
    to_type TEXT NOT NULL,
    to_bank_id INTEGER REFERENCES bank_accounts(id),
    amount REAL NOT NULL,
    fee REAL DEFAULT 0,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 7. CHI PHÍ & THU KHÁC
-- ============================================

-- Chi phí hoạt động
CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_number TEXT UNIQUE NOT NULL,
    expense_type_id INTEGER NOT NULL REFERENCES expense_types(id),
    expense_date DATE NOT NULL,
    amount REAL NOT NULL,
    payment_method TEXT DEFAULT 'CASH',
    bank_account_id INTEGER REFERENCES bank_accounts(id),
    description TEXT,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Thu khác (chiết khấu NCC...)
CREATE TABLE IF NOT EXISTS other_incomes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    income_number TEXT UNIQUE NOT NULL,
    income_type_id INTEGER NOT NULL REFERENCES income_types(id),
    income_date DATE NOT NULL,
    amount REAL NOT NULL,
    supplier_id INTEGER REFERENCES suppliers(id), -- Nếu là chiết khấu từ NCC
    payment_method TEXT DEFAULT 'CASH',
    bank_account_id INTEGER REFERENCES bank_accounts(id),
    description TEXT,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 8. LỊCH SỬ GIÁ
-- ============================================

CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    price_type TEXT NOT NULL, -- PURCHASE, SALE_DEFAULT, SALE_CUSTOMER
    customer_id INTEGER REFERENCES customers(id), -- Nếu là giá theo KH
    old_price REAL,
    new_price REAL NOT NULL,
    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    changed_by INTEGER REFERENCES users(id),
    notes TEXT
);

-- ============================================
-- 9. NHẮC NỢ
-- ============================================

-- Cài đặt nhắc nợ
CREATE TABLE IF NOT EXISTS debt_reminder_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reminder_days TEXT NOT NULL, -- JSON: [7, 14, 30]
    message_template TEXT NOT NULL, -- Template với biến {ten_kh}, {so_no}...
    send_time TEXT DEFAULT '09:00', -- Giờ gửi
    channel TEXT DEFAULT 'SMS', -- SMS, ZALO, BOTH
    is_active INTEGER DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Lịch sử gửi nhắc nợ
CREATE TABLE IF NOT EXISTS debt_reminder_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    reminder_date DATE NOT NULL,
    debt_amount REAL NOT NULL,
    message TEXT,
    channel TEXT,
    status TEXT, -- SENT, FAILED
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 10. HỆ THỐNG
-- ============================================

-- Người dùng
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'STAFF', -- OWNER, STAFF
    is_active INTEGER DEFAULT 1,
    last_login DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Cài đặt hệ thống
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    description TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Số thứ tự chứng từ
CREATE TABLE IF NOT EXISTS document_sequences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_type TEXT NOT NULL, -- PM, PB, PT, PC, NK, XK, TM, TB
    prefix TEXT NOT NULL,
    current_date TEXT NOT NULL, -- YYYYMMDD
    current_number INTEGER DEFAULT 0,
    UNIQUE(doc_type, current_date)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_id);
CREATE INDEX IF NOT EXISTS idx_customers_code ON customers(code);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_suppliers_code ON suppliers(code);
CREATE INDEX IF NOT EXISTS idx_inventory_lots_product ON inventory_lots(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_lots_warehouse ON inventory_lots(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier ON purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_date ON purchase_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_sales_orders_customer ON sales_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_date ON sales_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_sales_orders_employee ON sales_orders(employee_id);
CREATE INDEX IF NOT EXISTS idx_receivables_customer ON receivables(customer_id);
CREATE INDEX IF NOT EXISTS idx_payables_partner ON payables(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_cash_transactions_date ON cash_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_date ON bank_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_price_history_product ON price_history(product_id);

-- ============================================
-- DEFAULT DATA
-- ============================================

-- Kho mặc định
INSERT OR IGNORE INTO warehouses (code, name, is_default, is_active) 
VALUES ('KHO01', 'Kho chính', 1, 1);

-- Loại chi phí mặc định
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

-- Loại thu khác mặc định
INSERT OR IGNORE INTO income_types (code, name) VALUES 
('CHIET_KHAU', 'Chiết khấu từ NCC'),
('KHAC', 'Thu khác');

-- User mặc định (password: admin123)
INSERT OR IGNORE INTO users (username, password_hash, full_name, role) 
VALUES ('admin', 'admin123', 'Chủ cửa hàng', 'OWNER');

-- Cài đặt mặc định
INSERT OR IGNORE INTO settings (key, value, description) VALUES 
('company_name', 'Showroom Trường Thịnh', 'Tên cửa hàng'),
('company_address', 'Thửa đất số 286, tờ bản đồ số 24', 'Địa chỉ'),
('company_phone', '0967398812', 'Số điện thoại'),
('currency', 'VND', 'Đơn vị tiền tệ'),
('decimal_places', '0', 'Số chữ số thập phân cho tiền'),
('quantity_decimal_places', '2', 'Số chữ số thập phân cho số lượng');

-- Cài đặt nhắc nợ mặc định
INSERT OR IGNORE INTO debt_reminder_settings (reminder_days, message_template, send_time, channel) 
VALUES (
    '[7, 14, 30]',
    'Kính gửi {ten_kh}, Quý khách đang có công nợ {so_no} VND tại Showroom Trường Thịnh. Vui lòng thanh toán trước ngày {han_tt}. Xin cảm ơn!',
    '09:00',
    'SMS'
);
