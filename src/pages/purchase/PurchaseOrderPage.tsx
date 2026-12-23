import { useEffect, useState } from 'react';
import { 
  Card, Table, Button, Modal, Form, Input, Select, 
  InputNumber, DatePicker, message, Typography, Tag, Divider, Row, Col 
} from 'antd';
import { PlusOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getDatabase, generateDocNumber } from '../../database';

const { Title, Text } = Typography;

interface Supplier { id: number; code: string; name: string; }
interface Product { id: number; code: string; name: string; base_unit: string; }
interface Warehouse { id: number; code: string; name: string; }

interface OrderItem {
  key: string;
  product_id: number;
  product_code?: string;
  product_name?: string;
  quantity: number;
  unit: string;
  unit_price: number;
  amount: number;
}

interface PurchaseOrder {
  id: number;
  order_number: string;
  supplier_id: number;
  supplier_name?: string;
  order_date: string;
  total_amount: number;
  status: string;
}

function PurchaseOrderPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      const ordersData = await db.select<PurchaseOrder[]>(`
        SELECT po.*, s.name as supplier_name 
        FROM purchase_orders po 
        LEFT JOIN suppliers s ON po.supplier_id = s.id 
        ORDER BY po.order_date DESC, po.id DESC
        LIMIT 100
      `);
      setOrders(ordersData);
      
      const suppliersData = await db.select<Supplier[]>("SELECT id, code, name FROM suppliers WHERE is_active = 1");
      setSuppliers(suppliersData);
      
      const productsData = await db.select<Product[]>("SELECT id, code, name, base_unit FROM products WHERE is_active = 1");
      setProducts(productsData);
      
      const warehousesData = await db.select<Warehouse[]>("SELECT id, code, name FROM warehouses WHERE is_active = 1");
      setWarehouses(warehousesData);
    } catch (error) {
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleNewOrder = async () => {
    const orderNumber = await generateDocNumber('PM');
    form.resetFields();
    form.setFieldsValue({
      order_number: orderNumber,
      order_date: dayjs(),
      warehouse_id: warehouses.find(w => w.code === 'KHO01')?.id || warehouses[0]?.id,
    });
    setOrderItems([]);
    setModalVisible(true);
  };

  const addItem = () => {
    setOrderItems([...orderItems, {
      key: Date.now().toString(),
      product_id: 0,
      quantity: 1,
      unit: '',
      unit_price: 0,
      amount: 0,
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
          }
        }
        
        // Recalculate amount
        updated.amount = (updated.quantity || 0) * (updated.unit_price || 0);
        return updated;
      }
      return item;
    });
    setOrderItems(newItems);
  };

  const removeItem = (key: string) => {
    setOrderItems(orderItems.filter(item => item.key !== key));
  };

  const calculateTotal = () => {
    return orderItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      if (orderItems.length === 0) {
        message.warning('Vui lòng thêm ít nhất 1 sản phẩm!');
        return;
      }
      
      const invalidItems = orderItems.filter(item => !item.product_id || item.quantity <= 0);
      if (invalidItems.length > 0) {
        message.warning('Vui lòng kiểm tra lại sản phẩm và số lượng!');
        return;
      }
      
      const db = await getDatabase();
      const totalAmount = calculateTotal();
      
      // Insert purchase order
      await db.execute(`
        INSERT INTO purchase_orders (order_number, supplier_id, warehouse_id, order_date, total_amount, final_amount, debt_amount, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED')
      `, [
        values.order_number,
        values.supplier_id,
        values.warehouse_id,
        dayjs(values.order_date).format('YYYY-MM-DD'),
        totalAmount,
        totalAmount,
        totalAmount,
      ]);
      
      // Get the new order ID
      const orderResult = await db.select<{ id: number }[]>(
        "SELECT id FROM purchase_orders WHERE order_number = ?",
        [values.order_number]
      );
      const orderId = orderResult[0].id;
      
      // Insert items and create inventory lots
      for (const item of orderItems) {
        // Create lot number
        const lotNumber = `LOT-${values.order_number}-${item.product_code}`;
        
        // Insert inventory lot
        await db.execute(`
          INSERT INTO inventory_lots (lot_number, product_id, warehouse_id, purchase_order_id, quantity_initial, quantity_remaining, unit_cost, received_date, supplier_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          lotNumber,
          item.product_id,
          values.warehouse_id,
          orderId,
          item.quantity,
          item.quantity,
          item.unit_price,
          dayjs(values.order_date).format('YYYY-MM-DD'),
          values.supplier_id,
        ]);
        
        // Get lot ID
        const lotResult = await db.select<{ id: number }[]>(
          "SELECT id FROM inventory_lots WHERE lot_number = ?",
          [lotNumber]
        );
        const lotId = lotResult[0].id;
        
        // Insert order item
        await db.execute(`
          INSERT INTO purchase_order_items (purchase_order_id, product_id, lot_id, quantity, unit, unit_price, amount)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [orderId, item.product_id, lotId, item.quantity, item.unit, item.unit_price, item.amount]);
      }
      
      // Create payable (công nợ NCC)
      await db.execute(`
        INSERT INTO payables (partner_type, partner_id, reference_type, reference_id, reference_number, transaction_date, amount, balance)
        VALUES ('SUPPLIER', ?, 'PURCHASE', ?, ?, ?, ?, ?)
      `, [values.supplier_id, orderId, values.order_number, dayjs(values.order_date).format('YYYY-MM-DD'), totalAmount, totalAmount]);
      
      message.success('Đã lưu đơn mua hàng và nhập kho!');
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
    { title: 'NCC', dataIndex: 'supplier_name', ellipsis: true },
    { title: 'Tổng tiền', dataIndex: 'total_amount', width: 150, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    { title: 'Trạng thái', dataIndex: 'status', width: 100, render: (v: string) => <Tag color={v === 'COMPLETED' ? 'green' : 'orange'}>{v === 'COMPLETED' ? 'Hoàn thành' : 'Nháp'}</Tag> },
  ];

  const itemColumns = [
    {
      title: 'Sản phẩm', dataIndex: 'product_id', width: 300,
      render: (v: number, record: OrderItem) => (
        <Select style={{ width: '100%' }} value={v || undefined} onChange={(val) => updateItem(record.key, 'product_id', val)} placeholder="Chọn SP" showSearch optionFilterProp="children">
          {products.map(p => <Select.Option key={p.id} value={p.id}>{p.code} - {p.name}</Select.Option>)}
        </Select>
      )
    },
    { title: 'ĐVT', dataIndex: 'unit', width: 80 },
    {
      title: 'SL', dataIndex: 'quantity', width: 100,
      render: (v: number, record: OrderItem) => (
        <InputNumber min={0.01} value={v} onChange={(val) => updateItem(record.key, 'quantity', val)} style={{ width: '100%' }} />
      )
    },
    {
      title: 'Đơn giá', dataIndex: 'unit_price', width: 150,
      render: (v: number, record: OrderItem) => (
        <InputNumber min={0} value={v} onChange={(val) => updateItem(record.key, 'unit_price', val)} style={{ width: '100%' }} formatter={val => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
      )
    },
    { title: 'Thành tiền', dataIndex: 'amount', width: 150, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    {
      title: '', width: 50,
      render: (_: any, record: OrderItem) => (
        <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeItem(record.key)} />
      )
    },
  ];

  return (
    <div>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>🛒 Đơn mua hàng</Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleNewOrder}>Tạo đơn mua</Button>
        </div>
        <Table columns={columns} dataSource={orders} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      </Card>

      <Modal
        title="Tạo đơn mua hàng"
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        width={1000}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>Hủy</Button>,
          <Button key="save" type="primary" icon={<SaveOutlined />} onClick={handleSave}>Lưu & Nhập kho</Button>,
        ]}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="order_number" label="Số đơn"><Input disabled /></Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="order_date" label="Ngày" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="supplier_id" label="Nhà cung cấp" rules={[{ required: true }]}>
                <Select placeholder="Chọn NCC" showSearch optionFilterProp="children">
                  {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.code} - {s.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="warehouse_id" label="Kho nhập" rules={[{ required: true }]}>
            <Select>
              {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
            </Select>
          </Form.Item>
        </Form>

        <Divider>Chi tiết sản phẩm</Divider>
        
        <Button icon={<PlusOutlined />} onClick={addItem} style={{ marginBottom: 16 }}>Thêm sản phẩm</Button>
        
        <Table columns={itemColumns} dataSource={orderItems} rowKey="key" size="small" pagination={false} />
        
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Text strong style={{ fontSize: 18 }}>Tổng cộng: {new Intl.NumberFormat('vi-VN').format(calculateTotal())} VND</Text>
        </div>
      </Modal>
    </div>
  );
}

export default PurchaseOrderPage;
