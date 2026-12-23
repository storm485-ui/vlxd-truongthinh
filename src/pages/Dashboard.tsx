import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Typography } from 'antd';
import {
  ShoppingCartOutlined,
  TeamOutlined,
  AppstoreOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { getDatabase } from '../database';

const { Title } = Typography;

interface Stats {
  totalProducts: number;
  totalCustomers: number;
  totalSuppliers: number;
  totalInventoryValue: number;
}

function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalProducts: 0,
    totalCustomers: 0,
    totalSuppliers: 0,
    totalInventoryValue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const db = await getDatabase();
      
      const products = await db.select<{ count: number }[]>(
        "SELECT COUNT(*) as count FROM products WHERE is_active = 1"
      );
      
      const customers = await db.select<{ count: number }[]>(
        "SELECT COUNT(*) as count FROM customers WHERE is_active = 1"
      );
      
      const suppliers = await db.select<{ count: number }[]>(
        "SELECT COUNT(*) as count FROM suppliers WHERE is_active = 1"
      );
      
      const inventory = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(quantity_remaining * unit_cost), 0) as total FROM inventory_lots"
      );
      
      setStats({
        totalProducts: products[0]?.count || 0,
        totalCustomers: customers[0]?.count || 0,
        totalSuppliers: suppliers[0]?.count || 0,
        totalInventoryValue: inventory[0]?.total || 0,
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('vi-VN').format(value);
  };

  return (
    <div>
      <Title level={3}>📊 Tổng quan</Title>
      
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Hàng hóa"
              value={stats.totalProducts}
              prefix={<AppstoreOutlined />}
              suffix="sản phẩm"
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Khách hàng"
              value={stats.totalCustomers}
              prefix={<TeamOutlined />}
              suffix="khách"
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Nhà cung cấp"
              value={stats.totalSuppliers}
              prefix={<ShoppingCartOutlined />}
              suffix="NCC"
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Giá trị tồn kho"
              value={formatCurrency(stats.totalInventoryValue)}
              prefix={<DollarOutlined />}
              suffix="VND"
            />
          </Card>
        </Col>
      </Row>
      
      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col span={24}>
          <Card title="📌 Hướng dẫn nhanh">
            <ul>
              <li>Vào <strong>Import Excel</strong> để nhập dữ liệu từ file Excel có sẵn</li>
              <li>Quản lý <strong>Danh mục</strong>: Hàng hóa, Khách hàng, NCC, Nhà vận chuyển</li>
              <li>Tạo <strong>Đơn mua hàng</strong> để nhập kho theo lô</li>
              <li>Tạo <strong>Đơn bán hàng</strong> với chọn lô xuất đích danh</li>
              <li>Theo dõi <strong>Công nợ</strong> và <strong>Quỹ tiền</strong></li>
              <li>Xem <strong>Báo cáo</strong> doanh thu, lợi nhuận, tồn kho</li>
            </ul>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default Dashboard;
