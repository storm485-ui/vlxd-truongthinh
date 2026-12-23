import { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Input, InputNumber, message, Popconfirm, Typography, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getDatabase } from '../../database';

const { Title } = Typography;
const { Search } = Input;

interface Carrier {
  id: number;
  code: string;
  name: string;
  phone: string;
  opening_balance: number;
}

function CarriersPage() {
  const [data, setData] = useState<Carrier[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Carrier | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      const result = await db.select<Carrier[]>("SELECT * FROM carriers ORDER BY code");
      setData(result);
    } finally { setLoading(false); }
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      if (editing) {
        await db.execute(`UPDATE carriers SET code=?, name=?, phone=?, opening_balance=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
          [values.code, values.name, values.phone || '', values.opening_balance || 0, editing.id]);
      } else {
        await db.execute(`INSERT INTO carriers (code, name, phone, opening_balance, is_active) VALUES (?, ?, ?, ?, 1)`,
          [values.code, values.name, values.phone || '', values.opening_balance || 0]);
      }
      message.success('Đã lưu!');
      setModalVisible(false);
      loadData();
    } catch { message.error('Lỗi!'); }
  };

  const handleDelete = async (id: number) => {
    const db = await getDatabase();
    await db.execute("DELETE FROM carriers WHERE id = ?", [id]);
    message.success('Đã xóa!');
    loadData();
  };

  const filtered = data.filter(d => d.code.toLowerCase().includes(searchText.toLowerCase()) || d.name.toLowerCase().includes(searchText.toLowerCase()));

  const columns = [
    { title: 'Mã NVC', dataIndex: 'code', width: 120 },
    { title: 'Tên nhà vận chuyển', dataIndex: 'name' },
    { title: 'SĐT', dataIndex: 'phone', width: 150 },
    { title: 'Công nợ', dataIndex: 'opening_balance', width: 150, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    { title: '', width: 100, render: (_: any, r: Carrier) => (
      <Space>
        <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalVisible(true); }} />
        <Popconfirm title="Xóa?" onConfirm={() => handleDelete(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
      </Space>
    )}
  ];

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>🚚 Nhà vận chuyển</Title>
        <Space>
          <Search placeholder="Tìm..." allowClear style={{ width: 250 }} onChange={e => setSearchText(e.target.value)} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalVisible(true); }}>Thêm</Button>
        </Space>
      </div>
      <Table columns={columns} dataSource={filtered} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      <Modal title={editing ? 'Sửa NVC' : 'Thêm NVC'} open={modalVisible} onOk={handleSave} onCancel={() => setModalVisible(false)} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã NVC" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="name" label="Tên NVC" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="SĐT"><Input /></Form.Item>
          <Form.Item name="opening_balance" label="Công nợ đầu kỳ"><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

export default CarriersPage;
