import { useEffect, useState } from 'react';
import { Card, Table, Button, Modal, Form, Input, InputNumber, DatePicker, Select, message, Typography, Tabs, Tag } from 'antd';
import { DollarOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getDatabase, generateDocNumber } from '../../database';

const { Title, Text } = Typography;

interface Receivable {
  id: number;
  customer_id: number;
  customer_name: string;
  customer_code: string;
  total_debt: number;
}

interface Payable {
  id: number;
  partner_type: string;
  partner_id: number;
  partner_name: string;
  partner_code: string;
  total_debt: number;
}

// These are reserved for future use
// interface Customer { id: number; code: string; name: string; }
// interface Supplier { id: number; code: string; name: string; }
// interface Carrier { id: number; code: string; name: string; }

function DebtPage() {
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [payables, setPayables] = useState<Payable[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Receivable | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Payable | null>(null);
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      // Get receivables summary by customer
      const recvData = await db.select<Receivable[]>(`
        SELECT c.id as customer_id, c.code as customer_code, c.name as customer_name,
               COALESCE(SUM(r.balance), 0) + c.opening_balance as total_debt
        FROM customers c
        LEFT JOIN receivables r ON c.id = r.customer_id
        GROUP BY c.id
        HAVING total_debt <> 0
        ORDER BY total_debt DESC
      `);
      setReceivables(recvData);
      
      // Get payables summary
      const paySuppliers = await db.select<any[]>(`
        SELECT 'SUPPLIER' as partner_type, s.id as partner_id, s.code as partner_code, s.name as partner_name,
               COALESCE(SUM(p.balance), 0) + s.opening_balance as total_debt
        FROM suppliers s
        LEFT JOIN payables p ON p.partner_type = 'SUPPLIER' AND p.partner_id = s.id
        GROUP BY s.id
        HAVING total_debt <> 0
      `);
      
      const payCarriers = await db.select<any[]>(`
        SELECT 'CARRIER' as partner_type, c.id as partner_id, c.code as partner_code, c.name as partner_name,
               COALESCE(SUM(p.balance), 0) + c.opening_balance as total_debt
        FROM carriers c
        LEFT JOIN payables p ON p.partner_type = 'CARRIER' AND p.partner_id = c.id
        GROUP BY c.id
        HAVING total_debt <> 0
      `);
      
      setPayables([...paySuppliers, ...payCarriers].sort((a, b) => b.total_debt - a.total_debt));
    } catch (error) {
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleReceipt = async (record: Receivable) => {
    setSelectedCustomer(record);
    const receiptNumber = await generateDocNumber('PT');
    form.resetFields();
    form.setFieldsValue({
      receipt_number: receiptNumber,
      receipt_date: dayjs(),
      customer_id: record.customer_id,
      amount: record.total_debt,
    });
    setReceiptModalVisible(true);
  };

  const handlePayment = async (record: Payable) => {
    setSelectedPartner(record);
    const paymentNumber = await generateDocNumber('PC');
    form.resetFields();
    form.setFieldsValue({
      payment_number: paymentNumber,
      payment_date: dayjs(),
      partner_type: record.partner_type,
      partner_id: record.partner_id,
      amount: record.total_debt,
    });
    setPaymentModalVisible(true);
  };

  const saveReceipt = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      
      await db.execute(`
        INSERT INTO receipts (receipt_number, customer_id, receipt_date, amount, payment_method)
        VALUES (?, ?, ?, ?, ?)
      `, [values.receipt_number, values.customer_id, dayjs(values.receipt_date).format('YYYY-MM-DD'), values.amount, values.payment_method || 'CASH']);
      
      // Update receivables - reduce balance
      await db.execute(`
        UPDATE receivables SET balance = balance - ? WHERE customer_id = ? AND balance > 0
      `, [values.amount, values.customer_id]);
      
      // Record cash transaction
      await db.execute(`
        INSERT INTO cash_transactions (transaction_type, transaction_date, amount, balance, reference_type, description)
        VALUES ('IN', ?, ?, 0, 'RECEIPT', ?)
      `, [dayjs(values.receipt_date).format('YYYY-MM-DD'), values.amount, `Thu tiền KH: ${selectedCustomer?.customer_name}`]);
      
      message.success('Đã lưu phiếu thu!');
      setReceiptModalVisible(false);
      loadData();
    } catch (error) {
      message.error('Lỗi!');
    }
  };

  const savePayment = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      
      await db.execute(`
        INSERT INTO payments (payment_number, partner_type, partner_id, payment_date, amount, payment_method)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [values.payment_number, values.partner_type, values.partner_id, dayjs(values.payment_date).format('YYYY-MM-DD'), values.amount, values.payment_method || 'CASH']);
      
      // Update payables
      await db.execute(`
        UPDATE payables SET balance = balance - ? WHERE partner_type = ? AND partner_id = ? AND balance > 0
      `, [values.amount, values.partner_type, values.partner_id]);
      
      // Record cash transaction
      await db.execute(`
        INSERT INTO cash_transactions (transaction_type, transaction_date, amount, balance, reference_type, description)
        VALUES ('OUT', ?, ?, 0, 'PAYMENT', ?)
      `, [dayjs(values.payment_date).format('YYYY-MM-DD'), values.amount, `Chi trả ${values.partner_type === 'SUPPLIER' ? 'NCC' : 'NVC'}: ${selectedPartner?.partner_name}`]);
      
      message.success('Đã lưu phiếu chi!');
      setPaymentModalVisible(false);
      loadData();
    } catch (error) {
      message.error('Lỗi!');
    }
  };

  const receivableColumns = [
    { title: 'Mã KH', dataIndex: 'customer_code', width: 100 },
    { title: 'Tên khách hàng', dataIndex: 'customer_name', ellipsis: true },
    { 
      title: 'Công nợ', dataIndex: 'total_debt', width: 150, align: 'right' as const,
      render: (v: number) => <Text type={v < 0 ? 'success' : 'danger'}>{new Intl.NumberFormat('vi-VN').format(v)}</Text>
    },
    {
      title: '', width: 100,
      render: (_: any, record: Receivable) => record.total_debt > 0 && (
        <Button size="small" type="primary" icon={<DollarOutlined />} onClick={() => handleReceipt(record)}>Thu</Button>
      )
    },
  ];

  const payableColumns = [
    { title: 'Loại', dataIndex: 'partner_type', width: 80, render: (v: string) => <Tag color={v === 'SUPPLIER' ? 'blue' : 'green'}>{v === 'SUPPLIER' ? 'NCC' : 'NVC'}</Tag> },
    { title: 'Mã', dataIndex: 'partner_code', width: 100 },
    { title: 'Tên', dataIndex: 'partner_name', ellipsis: true },
    { 
      title: 'Công nợ', dataIndex: 'total_debt', width: 150, align: 'right' as const,
      render: (v: number) => <Text type="danger">{new Intl.NumberFormat('vi-VN').format(v)}</Text>
    },
    {
      title: '', width: 100,
      render: (_: any, record: Payable) => record.total_debt > 0 && (
        <Button size="small" type="primary" danger icon={<DollarOutlined />} onClick={() => handlePayment(record)}>Chi</Button>
      )
    },
  ];

  const totalReceivable = receivables.reduce((sum, r) => sum + (r.total_debt > 0 ? r.total_debt : 0), 0);
  const totalPayable = payables.reduce((sum, p) => sum + (p.total_debt > 0 ? p.total_debt : 0), 0);

  const tabItems = [
    {
      key: 'receivable',
      label: `Phải thu (${new Intl.NumberFormat('vi-VN').format(totalReceivable)})`,
      children: <Table columns={receivableColumns} dataSource={receivables} rowKey="customer_id" loading={loading} size="small" pagination={{ pageSize: 20 }} />,
    },
    {
      key: 'payable',
      label: `Phải trả (${new Intl.NumberFormat('vi-VN').format(totalPayable)})`,
      children: <Table columns={payableColumns} dataSource={payables} rowKey={r => `${r.partner_type}-${r.partner_id}`} loading={loading} size="small" pagination={{ pageSize: 20 }} />,
    },
  ];

  return (
    <div>
      <Card>
        <Title level={4}>💰 Công nợ</Title>
        <Tabs items={tabItems} />
      </Card>

      <Modal title={`Phiếu thu - ${selectedCustomer?.customer_name}`} open={receiptModalVisible} onOk={saveReceipt} onCancel={() => setReceiptModalVisible(false)} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="receipt_number" label="Số phiếu"><Input disabled /></Form.Item>
          <Form.Item name="customer_id" hidden><Input /></Form.Item>
          <Form.Item name="receipt_date" label="Ngày thu" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item>
          <Form.Item name="amount" label="Số tiền" rules={[{ required: true }]}><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
          <Form.Item name="payment_method" label="Hình thức">
            <Select defaultValue="CASH"><Select.Option value="CASH">Tiền mặt</Select.Option><Select.Option value="BANK">Chuyển khoản</Select.Option></Select>
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={`Phiếu chi - ${selectedPartner?.partner_name}`} open={paymentModalVisible} onOk={savePayment} onCancel={() => setPaymentModalVisible(false)} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="payment_number" label="Số phiếu"><Input disabled /></Form.Item>
          <Form.Item name="partner_type" hidden><Input /></Form.Item>
          <Form.Item name="partner_id" hidden><Input /></Form.Item>
          <Form.Item name="payment_date" label="Ngày chi" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item>
          <Form.Item name="amount" label="Số tiền" rules={[{ required: true }]}><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
          <Form.Item name="payment_method" label="Hình thức">
            <Select defaultValue="CASH"><Select.Option value="CASH">Tiền mặt</Select.Option><Select.Option value="BANK">Chuyển khoản</Select.Option></Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default DebtPage;
