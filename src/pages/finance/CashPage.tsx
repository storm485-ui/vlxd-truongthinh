import { useEffect, useState } from 'react';
import { Card, Table, Button, Modal, Form, Input, InputNumber, DatePicker, Select, message, Typography, Statistic, Row, Col, Space, Tag } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getDatabase, generateDocNumber } from '../../database';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface CashTransaction {
  id: number;
  transaction_type: string;
  transaction_date: string;
  amount: number;
  balance: number;
  reference_type: string;
  description: string;
}

function CashPage() {
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [transactionType, setTransactionType] = useState<'IN' | 'OUT'>('IN');
  const [cashBalance, setCashBalance] = useState(0);
  const [bankBalance, setBankBalance] = useState(0);
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      const data = await db.select<CashTransaction[]>(`
        SELECT * FROM cash_transactions 
        ORDER BY transaction_date DESC, id DESC
        LIMIT 100
      `);
      setTransactions(data);
      
      // Calculate balances
      const totals = await db.select<{ total_in: number; total_out: number }[]>(`
        SELECT 
          COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN amount ELSE 0 END), 0) as total_in,
          COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN amount ELSE 0 END), 0) as total_out
        FROM cash_transactions
      `);
      
      if (totals.length > 0) {
        setCashBalance(totals[0].total_in - totals[0].total_out);
      }
      
      // Bank balance
      const bankTotals = await db.select<{ total_in: number; total_out: number }[]>(`
        SELECT 
          COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN amount ELSE 0 END), 0) as total_in,
          COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN amount ELSE 0 END), 0) as total_out
        FROM bank_transactions
      `);
      
      if (bankTotals.length > 0) {
        setBankBalance(bankTotals[0].total_in - bankTotals[0].total_out);
      }
    } catch (error) {
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleAdd = async (type: 'IN' | 'OUT') => {
    setTransactionType(type);
    const prefix = type === 'IN' ? 'TM' : 'CM';
    const docNumber = await generateDocNumber(prefix);
    form.resetFields();
    form.setFieldsValue({
      doc_number: docNumber,
      transaction_date: dayjs(),
      reference_type: type === 'IN' ? 'OTHER_INCOME' : 'EXPENSE',
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      
      await db.execute(`
        INSERT INTO cash_transactions (transaction_type, transaction_date, amount, balance, reference_type, description)
        VALUES (?, ?, ?, 0, ?, ?)
      `, [
        transactionType,
        dayjs(values.transaction_date).format('YYYY-MM-DD'),
        values.amount,
        values.reference_type,
        values.description || '',
      ]);
      
      message.success('Đã lưu!');
      setModalVisible(false);
      loadData();
    } catch (error) {
      message.error('Lỗi!');
    }
  };

  const columns = [
    { 
      title: 'Ngày', dataIndex: 'transaction_date', width: 100,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY')
    },
    { 
      title: 'Loại', dataIndex: 'transaction_type', width: 80,
      render: (v: string) => <Tag color={v === 'IN' ? 'green' : 'red'}>{v === 'IN' ? 'Thu' : 'Chi'}</Tag>
    },
    {
      title: 'Phân loại', dataIndex: 'reference_type', width: 120,
      render: (v: string) => {
        const types: Record<string, string> = {
          'RECEIPT': 'Thu nợ KH',
          'PAYMENT': 'Trả nợ NCC/NVC',
          'EXPENSE': 'Chi phí',
          'OTHER_INCOME': 'Thu khác',
          'OWNER_INVEST': 'Chủ góp vốn',
          'OWNER_WITHDRAW': 'Chủ rút tiền',
        };
        return types[v] || v;
      }
    },
    { title: 'Diễn giải', dataIndex: 'description', ellipsis: true },
    { 
      title: 'Số tiền', dataIndex: 'amount', width: 150, align: 'right' as const,
      render: (v: number, r: CashTransaction) => (
        <Text type={r.transaction_type === 'IN' ? 'success' : 'danger'}>
          {r.transaction_type === 'IN' ? '+' : '-'}{new Intl.NumberFormat('vi-VN').format(v)}
        </Text>
      )
    },
  ];

  const referenceTypes = transactionType === 'IN' ? [
    { value: 'OTHER_INCOME', label: 'Thu khác' },
    { value: 'OWNER_INVEST', label: 'Chủ góp vốn' },
    { value: 'RECEIPT', label: 'Thu nợ KH' },
  ] : [
    { value: 'EXPENSE', label: 'Chi phí hoạt động' },
    { value: 'OWNER_WITHDRAW', label: 'Chủ rút tiền' },
    { value: 'PAYMENT', label: 'Trả nợ NCC/NVC' },
  ];

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic 
              title="Tiền mặt" 
              value={cashBalance} 
              precision={0}
              suffix="VND"
              valueStyle={{ color: cashBalance >= 0 ? '#3f8600' : '#cf1322' }}
              formatter={(v) => new Intl.NumberFormat('vi-VN').format(Number(v))}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic 
              title="Ngân hàng" 
              value={bankBalance} 
              precision={0}
              suffix="VND"
              valueStyle={{ color: '#1890ff' }}
              formatter={(v) => new Intl.NumberFormat('vi-VN').format(Number(v))}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic 
              title="Tổng quỹ" 
              value={cashBalance + bankBalance} 
              precision={0}
              suffix="VND"
              valueStyle={{ color: '#722ed1' }}
              formatter={(v) => new Intl.NumberFormat('vi-VN').format(Number(v))}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>💵 Quỹ tiền mặt</Title>
          <Space>
            <Button type="primary" icon={<ArrowDownOutlined />} onClick={() => handleAdd('IN')} style={{ background: '#52c41a' }}>
              Thu tiền
            </Button>
            <Button type="primary" danger icon={<ArrowUpOutlined />} onClick={() => handleAdd('OUT')}>
              Chi tiền
            </Button>
          </Space>
        </div>
        <Table columns={columns} dataSource={transactions} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      </Card>

      <Modal 
        title={transactionType === 'IN' ? '📥 Phiếu thu tiền mặt' : '📤 Phiếu chi tiền mặt'} 
        open={modalVisible} 
        onOk={handleSave} 
        onCancel={() => setModalVisible(false)} 
        okText="Lưu" 
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="doc_number" label="Số phiếu"><Input disabled /></Form.Item>
          <Form.Item name="transaction_date" label="Ngày" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="reference_type" label="Phân loại" rules={[{ required: true }]}>
            <Select options={referenceTypes} />
          </Form.Item>
          <Form.Item name="amount" label="Số tiền" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
          </Form.Item>
          <Form.Item name="description" label="Diễn giải">
            <TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default CashPage;
