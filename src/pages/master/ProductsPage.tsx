import { useEffect, useState } from 'react';
import { 
  Table, Button, Space, Modal, Form, Input, Select, 
  InputNumber, message, Popconfirm, Typography, Tag, Card 
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getDatabase } from '../../database';

const { Title } = Typography;
const { Search } = Input;

interface Product {
  id: number;
  code: string;
  name: string;
  group_id: number;
  group_name?: string;
  base_unit: string;
  default_price: number;
  min_stock: number;
  is_active: number;
}

interface ProductGroup {
  id: number;
  code: string;
  name: string;
}

function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [groups, setGroups] = useState<ProductGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      // Load product groups
      const groupsData = await db.select<ProductGroup[]>(
        "SELECT id, code, name FROM product_groups ORDER BY name"
      );
      setGroups(groupsData);
      
      // Load products with group name
      const productsData = await db.select<Product[]>(`
        SELECT p.*, pg.name as group_name 
        FROM products p 
        LEFT JOIN product_groups pg ON p.group_id = pg.id 
        ORDER BY p.code
      `);
      setProducts(productsData);
    } catch (error) {
      console.error('Failed to load products:', error);
      message.error('Lỗi tải dữ liệu!');
    } finally {
      setLoading(false);
    }
  }

  const handleAdd = () => {
    setEditingProduct(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Product) => {
    setEditingProduct(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: number) => {
    try {
      const db = await getDatabase();
      await db.execute("DELETE FROM products WHERE id = ?", [id]);
      message.success('Đã xóa sản phẩm!');
      loadData();
    } catch (error) {
      console.error('Failed to delete:', error);
      message.error('Lỗi xóa sản phẩm!');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const db = await getDatabase();
      
      if (editingProduct) {
        // Update
        await db.execute(
          `UPDATE products SET code=?, name=?, group_id=?, base_unit=?, default_price=?, min_stock=?, updated_at=CURRENT_TIMESTAMP 
           WHERE id=?`,
          [values.code, values.name, values.group_id, values.base_unit, values.default_price || 0, values.min_stock || 0, editingProduct.id]
        );
        message.success('Đã cập nhật sản phẩm!');
      } else {
        // Insert
        await db.execute(
          `INSERT INTO products (code, name, group_id, base_unit, default_price, min_stock, is_active) 
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [values.code, values.name, values.group_id, values.base_unit, values.default_price || 0, values.min_stock || 0]
        );
        message.success('Đã thêm sản phẩm!');
      }
      
      setModalVisible(false);
      loadData();
    } catch (error) {
      console.error('Failed to save:', error);
      message.error('Lỗi lưu sản phẩm!');
    }
  };

  const filteredProducts = products.filter(p => 
    p.code.toLowerCase().includes(searchText.toLowerCase()) ||
    p.name.toLowerCase().includes(searchText.toLowerCase())
  );

  const columns = [
    {
      title: 'Mã SP',
      dataIndex: 'code',
      key: 'code',
      width: 150,
    },
    {
      title: 'Tên sản phẩm',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
    },
    {
      title: 'Nhóm hàng',
      dataIndex: 'group_name',
      key: 'group_name',
      width: 150,
      render: (text: string) => text ? <Tag color="blue">{text}</Tag> : '-',
    },
    {
      title: 'ĐVT',
      dataIndex: 'base_unit',
      key: 'base_unit',
      width: 80,
    },
    {
      title: 'Giá bán',
      dataIndex: 'default_price',
      key: 'default_price',
      width: 120,
      align: 'right' as const,
      render: (value: number) => new Intl.NumberFormat('vi-VN').format(value),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      render: (_: any, record: Product) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          <Popconfirm
            title="Xác nhận xóa?"
            onConfirm={() => handleDelete(record.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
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
          <Title level={4} style={{ margin: 0 }}>📦 Danh mục hàng hóa</Title>
          <Space>
            <Search
              placeholder="Tìm theo mã, tên..."
              allowClear
              style={{ width: 250 }}
              onSearch={setSearchText}
              onChange={e => setSearchText(e.target.value)}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              Thêm mới
            </Button>
          </Space>
        </div>
        
        <Table
          columns={columns}
          dataSource={filteredProducts}
          rowKey="id"
          loading={loading}
          size="small"
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `Tổng: ${total} sản phẩm` }}
        />
      </Card>

      <Modal
        title={editingProduct ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        okText="Lưu"
        cancelText="Hủy"
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã sản phẩm" rules={[{ required: true, message: 'Nhập mã SP!' }]}>
            <Input placeholder="VD: SP001" />
          </Form.Item>
          <Form.Item name="name" label="Tên sản phẩm" rules={[{ required: true, message: 'Nhập tên SP!' }]}>
            <Input placeholder="VD: Xi măng Fico 50kg" />
          </Form.Item>
          <Form.Item name="group_id" label="Nhóm hàng">
            <Select placeholder="Chọn nhóm" allowClear>
              {groups.map(g => (
                <Select.Option key={g.id} value={g.id}>{g.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="base_unit" label="Đơn vị tính" rules={[{ required: true, message: 'Nhập ĐVT!' }]}>
            <Input placeholder="VD: Bao, Cây, m³" />
          </Form.Item>
          <Form.Item name="default_price" label="Giá bán mặc định">
            <InputNumber 
              style={{ width: '100%' }} 
              min={0} 
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => parseInt(value?.replace(/\$\s?|(,*)/g, '') || '0') as 0}
              placeholder="0"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default ProductsPage;
