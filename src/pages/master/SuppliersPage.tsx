import { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Input, InputNumber, message, Popconfirm, Typography, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getDatabase } from '../../database';

const { Title } = Typography;
const { Search, TextArea } = Input;

interface Supplier {
  id: number;
  code: string;
  name: string;
  phone: string;
  address: string;
  opening_balance: number;
}

function SuppliersPage() {
  const [data, setData] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      const result = await db.select<Supplier[]>("SELECT * FROM suppliers ORDER BY code");
      setData(result);
    } catch (error) {
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      if (editing) {
        await db.execute(`UPDATE suppliers SET code=?, name=?, phone=?, address=?, opening_balance=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
          [values.code, values.name, values.phone || '', values.address || '', values.opening_balance || 0, editing.id]);
      } else {
        await db.execute(`INSERT INTO suppliers (code, name, phone, address, opening_balance, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
          [values.code, values.name, values.phone || '', values.address || '', values.opening_balance || 0]);
      }
      message.success('Đã lưu!');
      setModalVisible(false);
      loadData();
    } catch { message.error('Lỗi!'); }
  };

  const handleDelete = async (id: number) => {
    const db = await getDatabase();
    await db.execute("DELETE FROM suppliers WHERE id = ?", [id]);
    message.success('Đã xóa!');
    loadData();
  };

  const filtered = data.filter(d => d.code.toLowerCase().includes(searchText.toLowerCase()) || d.name.toLowerCase().includes(searchText.toLowerCase()));

  const columns = [
    { title: 'Mã NCC', dataIndex: 'code', width: 120 },
    { title: 'Tên nhà cung cấp', dataIndex: 'name', ellipsis: true },
    { title: 'SĐT', dataIndex: 'phone', width: 120 },
    { title: 'Địa chỉ', dataIndex: 'address', ellipsis: true },
    { title: 'Công nợ', dataIndex: 'opening_balance', width: 150, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('vi-VN').format(v) },
    { title: '', width: 100, render: (_: any, r: Supplier) => (
      <Space>
        <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalVisible(true); }} />
        <Popconfirm title="Xóa?" onConfirm={() => handleDelete(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
      </Space>
    )}
  ];

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>🏭 Nhà cung cấp</Title>
        <Space>
          <Search placeholder="Tìm..." allowClear style={{ width: 250 }} onChange={e => setSearchText(e.target.value)} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalVisible(true); }}>Thêm</Button>
        </Space>
      </div>
      <Table columns={columns} dataSource={filtered} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
      <Modal title={editing ? 'Sửa NCC' : 'Thêm NCC'} open={modalVisible} onOk={handleSave} onCancel={() => setModalVisible(false)} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã NCC" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="name" label="Tên NCC" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="SĐT"><Input /></Form.Item>
          <Form.Item name="address" label="Địa chỉ"><TextArea rows={2} /></Form.Item>
          <Form.Item name="opening_balance" label="Công nợ đầu kỳ"><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

export default SuppliersPage;
