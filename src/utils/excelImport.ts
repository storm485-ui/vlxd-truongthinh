import * as XLSX from 'xlsx';
import { readFile } from '@tauri-apps/plugin-fs';
import { getDatabase } from '../database';

// Types for imported data
interface CustomerImport {
  code: string;
  name: string;
  phone: string;
  address: string;
  opening_balance: number;
}

interface SupplierImport {
  code: string;
  name: string;
  opening_balance: number;
}

interface ProductImport {
  code: string;
  name: string;
  unit: string;
  group_name: string;
  quantity: number;
  value: number;
}

// Parse Vietnamese number format (1.234.567 -> 1234567)
function parseVietnameseNumber(value: any): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  
  const str = String(value).trim();
  // Remove dots used as thousand separators
  const cleaned = str.replace(/\./g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

// Import customers from Cong_no_khach_hang.xlsx
export async function importCustomers(filePath: string): Promise<{ success: number; errors: string[] }> {
  const db = await getDatabase();
  // Read file using Tauri fs plugin (returns Uint8Array)
  const fileData = await readFile(filePath);
  const workbook = XLSX.read(fileData, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][];
  
  const result = { success: 0, errors: [] as string[] };
  
  // Data starts from row 8 (index 7), header is at row 6 (index 5)
  // Columns: 0=Mã KH, 1=Tên KH, 2=Nhóm, 3=SĐT, 4=Email, 5=Nợ đầu kỳ, ...8=Nợ cuối kỳ, ...12=Địa chỉ
  
  for (let i = 8; i < data.length; i++) {
    const row = data[i];
    if (!row[0] || !row[1]) continue; // Skip empty rows
    
    const customer: CustomerImport = {
      code: String(row[0]).trim(),
      name: String(row[1]).trim(),
      phone: String(row[3] || '').trim(),
      address: String(row[12] || '').trim(),
      opening_balance: parseVietnameseNumber(row[8]) // Nợ cuối kỳ as opening balance
    };
    
    try {
      await db.execute(
        `INSERT OR REPLACE INTO customers (code, name, phone, address, opening_balance, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [customer.code, customer.name, customer.phone, customer.address, customer.opening_balance]
      );
      result.success++;
    } catch (error) {
      result.errors.push(`Row ${i + 1}: ${error}`);
    }
  }
  
  return result;
}

// Import suppliers from Cong_no_nha_cung_cap.xlsx
export async function importSuppliers(filePath: string): Promise<{ success: number; errors: string[] }> {
  const db = await getDatabase();
  // Read file using Tauri fs plugin
  const fileData = await readFile(filePath);
  const workbook = XLSX.read(fileData, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][];
  
  const result = { success: 0, errors: [] as string[] };
  
  // Data starts from row 9 (index 8), header is at row 7 (index 6)
  // Columns: 0=Mã NCC, 1=Tên NCC, 2=Nợ đầu kỳ, 3=Tăng, 4=Giảm, 5=Nợ cuối kỳ
  
  for (let i = 9; i < data.length; i++) {
    const row = data[i];
    if (!row[0] || !row[1]) continue;
    
    const supplier: SupplierImport = {
      code: String(row[0]).trim(),
      name: String(row[1]).trim(),
      opening_balance: parseVietnameseNumber(row[5]) // Nợ cuối kỳ
    };
    
    try {
      await db.execute(
        `INSERT OR REPLACE INTO suppliers (code, name, opening_balance, is_active)
         VALUES (?, ?, ?, 1)`,
        [supplier.code, supplier.name, supplier.opening_balance]
      );
      result.success++;
    } catch (error) {
      result.errors.push(`Row ${i + 1}: ${error}`);
    }
  }
  
  return result;
}

// Import products from Tong_hop_nhap_xuat_ton_kho.xlsx
export async function importProducts(filePath: string): Promise<{ success: number; errors: string[] }> {
  const db = await getDatabase();
  // Read file using Tauri fs plugin
  const fileData = await readFile(filePath);
  const workbook = XLSX.read(fileData, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][];
  
  const result = { success: 0, errors: [] as string[] };
  
  // Get default warehouse
  const warehouses = await db.select<{ id: number }[]>(
    "SELECT id FROM warehouses WHERE is_default = 1 LIMIT 1"
  );
  const warehouseId = warehouses.length > 0 ? warehouses[0].id : 1;
  
  // Create product groups from unique values
  const groups = new Map<string, number>();
  
  // Data starts from row 9 (index 8)
  // Columns: 0=Mã SKU, 1=Tên hàng, 2=ĐVT, 3=Nhóm, 4=Tồn đầu SL, 5=Tồn đầu GT, ...10=Tồn cuối SL, 11=Tồn cuối GT
  
  for (let i = 9; i < data.length; i++) {
    const row = data[i];
    if (!row[0] || !row[1]) continue;
    
    const product: ProductImport = {
      code: String(row[0]).trim(),
      name: String(row[1]).trim(),
      unit: String(row[2] || 'Cái').trim(),
      group_name: String(row[3] || 'Khác').trim(),
      quantity: parseVietnameseNumber(row[10]), // Tồn cuối kỳ SL
      value: parseVietnameseNumber(row[11]) // Tồn cuối kỳ GT
    };
    
    try {
      // Get or create product group
      let groupId: number;
      if (groups.has(product.group_name)) {
        groupId = groups.get(product.group_name)!;
      } else {
        // Check if group exists
        const existing = await db.select<{ id: number }[]>(
          "SELECT id FROM product_groups WHERE name = ?",
          [product.group_name]
        );
        
        if (existing.length > 0) {
          groupId = existing[0].id;
        } else {
          // Create new group
          const groupCode = `GR${String(groups.size + 1).padStart(3, '0')}`;
          await db.execute(
            "INSERT INTO product_groups (code, name) VALUES (?, ?)",
            [groupCode, product.group_name]
          );
          const newGroup = await db.select<{ id: number }[]>(
            "SELECT id FROM product_groups WHERE code = ?",
            [groupCode]
          );
          groupId = newGroup[0].id;
        }
        groups.set(product.group_name, groupId);
      }
      
      // Insert product
      await db.execute(
        `INSERT OR REPLACE INTO products (code, name, group_id, base_unit, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [product.code, product.name, groupId, product.unit]
      );
      
      // Get product ID
      const products = await db.select<{ id: number }[]>(
        "SELECT id FROM products WHERE code = ?",
        [product.code]
      );
      const productId = products[0].id;
      
      // Create inventory lot if there's stock
      if (product.quantity > 0) {
        const unitCost = product.value / product.quantity;
        const lotNumber = `LOT-${product.code}-INIT`;
        
        await db.execute(
          `INSERT OR REPLACE INTO inventory_lots 
           (lot_number, product_id, warehouse_id, quantity_initial, quantity_remaining, unit_cost, received_date, notes)
           VALUES (?, ?, ?, ?, ?, ?, date('now'), 'Import từ Excel')`,
          [lotNumber, productId, warehouseId, product.quantity, product.quantity, unitCost]
        );
      }
      
      result.success++;
    } catch (error) {
      result.errors.push(`Row ${i + 1}: ${error}`);
    }
  }
  
  return result;
}

// Import all data from VLEL folder
export async function importAllFromFolder(folderPath: string): Promise<{
  customers: { success: number; errors: string[] };
  suppliers: { success: number; errors: string[] };
  products: { success: number; errors: string[] };
}> {
  const results = {
    customers: { success: 0, errors: [] as string[] },
    suppliers: { success: 0, errors: [] as string[] },
    products: { success: 0, errors: [] as string[] }
  };
  
  try {
    results.customers = await importCustomers(`${folderPath}/Cong_no_khach_hang.xlsx`);
  } catch (error) {
    results.customers.errors.push(`Failed to import: ${error}`);
  }
  
  try {
    results.suppliers = await importSuppliers(`${folderPath}/Cong_no_nha_cung_cap.xlsx`);
  } catch (error) {
    results.suppliers.errors.push(`Failed to import: ${error}`);
  }
  
  try {
    results.products = await importProducts(`${folderPath}/Tong_hop_nhap_xuat_ton_kho (2).xlsx`);
  } catch (error) {
    results.products.errors.push(`Failed to import: ${error}`);
  }
  
  return results;
}
