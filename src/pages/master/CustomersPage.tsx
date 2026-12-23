import { useEffect, useState } from 'react';
import { 
  Table, Button, Space, Modal, Form, Input, 
  InputNumber, message, Popconfirm, Typography, Card 
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getDatabase } from '../../database';

const { Title } = Typography;
const { Search } = Input;
const { TextArea } = Input;

interface Customer {
  id: number;
  code: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  opening_balance: number;
  is_active: number;
}

function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      const data = await db.select<Customer[]>(
        "SELECT * FROM customers ORDER BY code"
      );
      setCustomers(data);
    } catch (error) {
      console.error('Failed to load:', error);
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleAdd = () => {
    setEditingCustomer(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Customer) => {
    setEditingCustomer(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: number) => {
    try {
      const db = await getDatabase();
      await db.execute("DELETE FROM customers WHERE id = ?", [id]);
      message.success('Đã xóa khách hàng!');
      loadData();
    } catch (error) {
      message.error('Lỗi xóa!');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      
      if (editingCustomer) {
        await db.execute(
          `UPDATE customers SET code=?, name=?, phone=?, email=?, address=?, opening_balance=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
          [values.code, values.name, values.phone || '', values.email || '', values.address || '', values.opening_balance || 0, editingCustomer.id]
        );
        message.success('Đã cập nhật!');
      } else {
        await db.execute(
          `INSERT INTO customers (code, name, phone, email, address, opening_balance, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [values.code, values.name, values.phone || '', values.email || '', values.address || '', values.opening_balance || 0]
        );
        message.success('Đã thêm!');
      }
      
      setModalVisible(false);
      loadData();
    } catch (error) {
      message.error('Lỗi lưu!');
    }
  };

  const filteredData = customers.filter(c => 
    c.code.toLowerCase().includes(searchText.toLowerCase()) ||
    c.name.toLowerCase().includes(searchText.toLowerCase()) ||
    (c.phone && c.phone.includes(searchText))
  );

  const columns = [
    { title: 'Mã KH', dataIndex: 'code', key: 'code', width: 120 },
    { title: 'Tên khách hàng', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: 'Số điện thoại', dataIndex: 'phone', key: 'phone', width: 120 },
    { title: 'Địa chỉ', dataIndex: 'address', key: 'address', ellipsis: true },
    { 
      title: 'Công nợ', 
      dataIndex: 'opening_balance', 
      key: 'opening_balance', 
      width: 150,
      align: 'right' as const,
      render: (v: number) => new Intl.NumberFormat('vi-VN').format(v),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      render: (_: any, record: Customer) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          <Popconfirm title="Xác nhận xóa?" onConfirm={() => handleDelete(record.id)} okText="Xóa" cancelText="Hủy">
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>👥 Danh mục khách hàng</Title>
          <Space>
            <Search placeholder="Tìm..." allowClear style={{ width: 250 }} onSearch={setSearchText} onChange={e => setSearchText(e.target.value)} />
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>Thêm mới</Button>
          </Space>
        </div>
        <Table columns={columns} dataSource={filteredData} rowKey="id" loading={loading} size="small" 
          pagination={{ pageSize: 20, showTotal: (total) => `Tổng: ${total}` }} />
      </Card>

      <Modal title={editingCustomer ? 'Sửa khách hàng' : 'Thêm khách hàng'} open={modalVisible} onOk={handleSave} onCancel={() => setModalVisible(false)} okText="Lưu" cancelText="Hủy" width={600}>
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã KH" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="name" label="Tên khách hàng" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="Số điện thoại"><Input /></Form.Item>
          <Form.Item name="email" label="Email"><Input /></Form.Item>
          <Form.Item name="address" label="Địa chỉ"><TextArea rows={2} /></Form.Item>
          <Form.Item name="opening_balance" label="Công nợ đầu kỳ">
            <InputNumber style={{ width: '100%' }} min={0} formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default CustomersPage;
