import { useEffect, useState } from 'react';
import { 
  Card, Table, Button, Modal, Form, Input, Select, 
  InputNumber, DatePicker, message, Typography, Tag, Divider, Row, Col, Alert
} from 'antd';
import { PlusOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getDatabase, generateDocNumber } from '../../database';

const { Title, Text } = Typography;

interface Customer { id: number; code: string; name: string; }
interface Employee { id: number; code: string; name: string; }
interface Product { id: number; code: string; name: string; base_unit: string; default_price: number; }
interface Warehouse { id: number; code: string; name: string; }
interface Carrier { id: number; code: string; name: string; }
interface InventoryLot { 
  id: number; lot_number: string; product_id: number; 
  quantity_remaining: number; unit_cost: number; received_date: string; 
}

interface OrderItem {
  key: string;
  product_id: number;
  product_code?: string;
  product_name?: string;
  lot_id: number;
  lot_number?: string;
  quantity: number;
  available_qty?: number;
  unit: string;
  unit_price: number;
  unit_cost: number;
  amount: number;
  profit: number;
}

interface SalesOrder {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name?: string;
  order_date: string;
  total_amount: number;
  status: string;
}

function SalesOrderPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [shippingAmount, setShippingAmount] = useState(0);
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      const ordersData = await db.select<SalesOrder[]>(`
        SELECT so.*, c.name as customer_name 
        FROM sales_orders so 
        LEFT JOIN customers c ON so.customer_id = c.id 
        ORDER BY so.order_date DESC, so.id DESC LIMIT 100
      `);
      setOrders(ordersData);
      
      setCustomers(await db.select("SELECT id, code, name FROM customers WHERE is_active = 1"));
      setEmployees(await db.select("SELECT id, code, name FROM employees WHERE is_active = 1"));
      setProducts(await db.select("SELECT id, code, name, base_unit, default_price FROM products WHERE is_active = 1"));
      setWarehouses(await db.select("SELECT id, code, name FROM warehouses WHERE is_active = 1"));
      setCarriers(await db.select("SELECT id, code, name FROM carriers WHERE is_active = 1"));
      
      // Load lots with remaining quantity > 0
      const lotsData = await db.select<InventoryLot[]>(
        "SELECT * FROM inventory_lots WHERE quantity_remaining > 0 ORDER BY received_date"
      );
      setLots(lotsData);
    } catch (error) {
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleNewOrder = async () => {
    const orderNumber = await generateDocNumber('PB');
    form.resetFields();
    form.setFieldsValue({
      order_number: orderNumber,
      order_date: dayjs(),
      warehouse_id: warehouses.find(w => w.code === 'KHO01')?.id || warehouses[0]?.id,
    });
    setOrderItems([]);
    setShippingAmount(0);
    setModalVisible(true);
  };

  const getProductLots = (productId: number) => {
    return lots.filter(l => l.product_id === productId && l.quantity_remaining > 0);
  };

  const addItem = () => {
    setOrderItems([...orderItems, {
      key: Date.now().toString(),
      product_id: 0,
      lot_id: 0,
      quantity: 1,
      unit: '',
      unit_price: 0,
      unit_cost: 0,
      amount: 0,
      profit: 0,
    }]);
  };

  const updateItem = (key: string, field: string, value: any) => {
    const newItems = orderItems.map(item => {
      if (item.key === key) {
        const updated = { ...item, [field]: value };
        
        if (field === 'product_id') {
          const product = products.find(p => p.id === value);
          if (product) {
            updated.product_code = product.code;
            updated.product_name = product.name;
            updated.unit = product.base_unit;
            updated.unit_price = product.default_price;
            updated.lot_id = 0; // Reset lot selection
          }
        }
        
        if (field === 'lot_id') {
          const lot = lots.find(l => l.id === value);
          if (lot) {
            updated.lot_number = lot.lot_number;
            updated.unit_cost = lot.unit_cost;
            updated.available_qty = lot.quantity_remaining;
          }
        }
        
        // Recalculate
        updated.amount = (updated.quantity || 0) * (updated.unit_price || 0);
        updated.profit = updated.amount - ((updated.quantity || 0) * (updated.unit_cost || 0));
        return updated;
      }
      return item;
    });
    setOrderItems(newItems);
  };

  const removeItem = (key: string) => {
    setOrderItems(orderItems.filter(item => item.key !== key));
  };

  const calculateTotal = () => orderItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  const calculateProfit = () => orderItems.reduce((sum, item) => sum + (item.profit || 0), 0);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      if (orderItems.length === 0) {
        message.warning('Vui lòng thêm ít nhất 1 sản phẩm!');
        return;
      }
      
      // Validate items
      for (const item of orderItems) {
        if (!item.product_id || !item.lot_id) {
          message.warning('Vui lòng chọn sản phẩm và lô cho tất cả các dòng!');
          return;
        }
        if (item.quantity > (item.available_qty || 0)) {
          message.error(`Số lượng vượt quá tồn kho lô ${item.lot_number}!`);
          return;
        }
      }
      
      const db = await getDatabase();
      const totalAmount = calculateTotal();
      const finalAmount = totalAmount + shippingAmount;
      
      // Insert sales order
      await db.execute(`
        INSERT INTO sales_orders (order_number, customer_id, employee_id, warehouse_id, order_date, total_amount, shipping_amount, final_amount, debt_amount, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED')
      `, [
        values.order_number,
        values.customer_id,
        values.employee_id || null,
        values.warehouse_id,
        dayjs(values.order_date).format('YYYY-MM-DD'),
        totalAmount,
        shippingAmount,
        finalAmount,
        finalAmount,
      ]);
      
      const orderResult = await db.select<{ id: number }[]>("SELECT id FROM sales_orders WHERE order_number = ?", [values.order_number]);
      const orderId = orderResult[0].id;
      
      // Insert items and update lots
      for (const item of orderItems) {
        await db.execute(`
          INSERT INTO sales_order_items (sales_order_id, product_id, lot_id, quantity, unit, unit_price, unit_cost, amount, profit)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [orderId, item.product_id, item.lot_id, item.quantity, item.unit, item.unit_price, item.unit_cost, item.amount, item.profit]);
        
        // Update lot quantity
        await db.execute(
          "UPDATE inventory_lots SET quantity_remaining = quantity_remaining - ? WHERE id = ?",
          [item.quantity, item.lot_id]
        );
      }
      
      // Insert shipping cost if any
      if (shippingAmount > 0 && values.carrier_id) {
        await db.execute(`
          INSERT INTO sales_order_shipping (sales_order_id, carrier_id, amount)
          VALUES (?, ?, ?)
        `, [orderId, values.carrier_id, shippingAmount]);
        
        // Create payable for carrier
        await db.execute(`
          INSERT INTO payables (partner_type, partner_id, reference_type, reference_id, reference_number, transaction_date, amount, balance)
          VALUES ('CARRIER', ?, 'SHIPPING', ?, ?, ?, ?, ?)
        `, [values.carrier_id, orderId, values.order_number, dayjs(values.order_date).format('YYYY-MM-DD'), shippingAmount, shippingAmount]);
      }
      
      // Create receivable
      await db.execute(`
        INSERT INTO receivables (customer_id, reference_type, reference_id, reference_number, transaction_date, amount, balance)
        VALUES (?, 'SALE', ?, ?, ?, ?, ?)
      `, [values.customer_id, orderId, values.order_number, dayjs(values.order_date).format('YYYY-MM-DD'), finalAmount, finalAmount]);
      
      message.success('Đã lưu đơn bán hàng!');
      setModalVisible(false);
      loadData();
    } catch (error) {
      console.error('Save error:', error);
      message.error('Lỗi lưu đơn hàng!');
    }
  };

  const columns = [
    { title: 'Số đơn', dataIndex: 'order_number', width: 150 },
    { title: 'Ngày', dataIndex: 'order_date', width: 100, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: 'Khách hàng', dataIndex: 'customer_name', ellipsis: true },
    { title: 'Tổng tiền', dataIndex: 'total_amount', width: 150, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    { title: 'Trạng thái', dataIndex: 'status', width: 100, render: (v: string) => <Tag color={v === 'COMPLETED' ? 'green' : 'orange'}>{v === 'COMPLETED' ? 'Hoàn thành' : 'Nháp'}</Tag> },
  ];

  const itemColumns = [
    {
      title: 'Sản phẩm', dataIndex: 'product_id', width: 200,
      render: (v: number, record: OrderItem) => (
        <Select style={{ width: '100%' }} value={v || undefined} onChange={(val) => updateItem(record.key, 'product_id', val)} placeholder="Chọn SP" showSearch optionFilterProp="children">
          {products.map(p => <Select.Option key={p.id} value={p.id}>{p.code} - {p.name}</Select.Option>)}
        </Select>
      )
    },
    {
      title: 'Lô hàng', dataIndex: 'lot_id', width: 200,
      render: (v: number, record: OrderItem) => {
        const productLots = getProductLots(record.product_id);
        return (
          <Select style={{ width: '100%' }} value={v || undefined} onChange={(val) => updateItem(record.key, 'lot_id', val)} placeholder="Chọn lô" disabled={!record.product_id}>
            {productLots.map(l => (
              <Select.Option key={l.id} value={l.id}>
                {l.lot_number} (Còn: {l.quantity_remaining}, GV: {new Intl.NumberFormat('vi-VN').format(l.unit_cost)})
              </Select.Option>
            ))}
          </Select>
        );
      }
    },
    { title: 'ĐVT', dataIndex: 'unit', width: 60 },
    {
      title: 'SL', dataIndex: 'quantity', width: 80,
      render: (v: number, record: OrderItem) => (
        <InputNumber min={0.01} max={record.available_qty || 999999} value={v} onChange={(val) => updateItem(record.key, 'quantity', val)} style={{ width: '100%' }} />
      )
    },
    {
      title: 'Đơn giá', dataIndex: 'unit_price', width: 120,
      render: (v: number, record: OrderItem) => (
        <InputNumber min={0} value={v} onChange={(val) => updateItem(record.key, 'unit_price', val)} style={{ width: '100%' }} />
      )
    },
    { title: 'Thành tiền', dataIndex: 'amount', width: 120, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    { title: 'Lãi', dataIndex: 'profit', width: 100, align: 'right' as const, render: (v: number) => <Text type={v >= 0 ? 'success' : 'danger'}>{new Intl.NumberFormat('vi-VN').format(v)}</Text> },
    { title: '', width: 40, render: (_: any, record: OrderItem) => <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeItem(record.key)} /> },
  ];

  return (
    <div>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>🛍️ Đơn bán hàng</Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleNewOrder}>Tạo đơn bán</Button>
        </div>
        <Table columns={columns} dataSource={orders} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      </Card>

      <Modal title="Tạo đơn bán hàng" open={modalVisible} onCancel={() => setModalVisible(false)} width={1200}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>Hủy</Button>,
          <Button key="save" type="primary" icon={<SaveOutlined />} onClick={handleSave}>Lưu & Xuất kho</Button>,
        ]}>
        <Alert message="Chọn lô xuất đích danh cho từng sản phẩm. Giá vốn được tính theo giá vốn của lô." type="info" showIcon style={{ marginBottom: 16 }} />
        
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={6}><Form.Item name="order_number" label="Số đơn"><Input disabled /></Form.Item></Col>
            <Col span={6}><Form.Item name="order_date" label="Ngày" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
            <Col span={6}>
              <Form.Item name="customer_id" label="Khách hàng" rules={[{ required: true }]}>
                <Select placeholder="Chọn KH" showSearch optionFilterProp="children">
                  {customers.map(c => <Select.Option key={c.id} value={c.id}>{c.code} - {c.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="employee_id" label="Sale">
                <Select placeholder="Chọn Sale" allowClear>
                  {employees.map(e => <Select.Option key={e.id} value={e.id}>{e.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}><Form.Item name="warehouse_id" label="Kho xuất" rules={[{ required: true }]}><Select>{warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}</Select></Form.Item></Col>
            <Col span={8}>
              <Form.Item name="carrier_id" label="Nhà vận chuyển">
                <Select placeholder="Chọn NVC" allowClear>
                  {carriers.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Phí vận chuyển">
                <InputNumber style={{ width: '100%' }} min={0} value={shippingAmount} onChange={(v) => setShippingAmount(v || 0)} />
              </Form.Item>
            </Col>
          </Row>
        </Form>

        <Divider>Chi tiết sản phẩm</Divider>
        <Button icon={<PlusOutlined />} onClick={addItem} style={{ marginBottom: 16 }}>Thêm SP</Button>
        <Table columns={itemColumns} dataSource={orderItems} rowKey="key" size="small" pagination={false} scroll={{ x: 1100 }} />
        
        <Row gutter={16} style={{ marginTop: 16, textAlign: 'right' }}>
          <Col span={8}><Text>Tiền hàng: <strong>{new Intl.NumberFormat('vi-VN').format(calculateTotal())}</strong></Text></Col>
          <Col span={8}><Text>Vận chuyển: <strong>{new Intl.NumberFormat('vi-VN').format(shippingAmount)}</strong></Text></Col>
          <Col span={8}><Text style={{ fontSize: 18 }}>Tổng: <strong>{new Intl.NumberFormat('vi-VN').format(calculateTotal() + shippingAmount)} VND</strong></Text></Col>
        </Row>
        <div style={{ textAlign: 'right', marginTop: 8 }}>
          <Text type="success">Lợi nhuận dự kiến: {new Intl.NumberFormat('vi-VN').format(calculateProfit() - shippingAmount)} VND</Text>
        </div>
      </Modal>
    </div>
  );
}

export default SalesOrderPage;
