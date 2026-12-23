import { useEffect, useState } from 'react';
import { ConfigProvider, Layout, Menu, theme, Typography, Spin, message } from 'antd';
import {
  HomeOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  TeamOutlined,
  BankOutlined,
  BarChartOutlined,
  SettingOutlined,
  DatabaseOutlined,
  CarOutlined,
  UserOutlined,
  AppstoreOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';

import { initDatabase } from './database';

// Pages
import Dashboard from './pages/Dashboard';
import ProductsPage from './pages/master/ProductsPage';
import CustomersPage from './pages/master/CustomersPage';
import SuppliersPage from './pages/master/SuppliersPage';
import CarriersPage from './pages/master/CarriersPage';
import EmployeesPage from './pages/master/EmployeesPage';
import ImportPage from './pages/ImportPage';
import PurchaseOrderPage from './pages/purchase/PurchaseOrderPage';
import SalesOrderPage from './pages/sales/SalesOrderPage';
import DebtPage from './pages/debt/DebtPage';
import CashPage from './pages/finance/CashPage';
import ReportsPage from './pages/reports/ReportsPage';

import './App.css';

dayjs.locale('vi');

const { Header, Sider, Content } = Layout;
const { Title } = Typography;

type PageKey = 'dashboard' | 'products' | 'customers' | 'suppliers' | 'carriers' | 'employees' | 'purchase' | 'sales' | 'debt' | 'finance' | 'reports' | 'settings' | 'import';

function App() {
  const [currentPage, setCurrentPage] = useState<PageKey>('dashboard');
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // Initialize database on app start
    initDatabase()
      .then(() => {
        console.log('Database initialized');
        setLoading(false);
      })
      .catch((error) => {
        console.error('Failed to initialize database:', error);
        message.error('Lỗi khởi tạo database!');
        setLoading(false);
      });
  }, []);

  const menuItems = [
    {
      key: 'dashboard',
      icon: <HomeOutlined />,
      label: 'Tổng quan',
    },
    {
      key: 'master',
      icon: <DatabaseOutlined />,
      label: 'Danh mục',
      children: [
        { key: 'products', icon: <AppstoreOutlined />, label: 'Hàng hóa' },
        { key: 'customers', icon: <TeamOutlined />, label: 'Khách hàng' },
        { key: 'suppliers', icon: <ShoppingOutlined />, label: 'Nhà cung cấp' },
        { key: 'carriers', icon: <CarOutlined />, label: 'Nhà vận chuyển' },
        { key: 'employees', icon: <UserOutlined />, label: 'Nhân viên' },
      ],
    },
    {
      key: 'purchase',
      icon: <ShoppingCartOutlined />,
      label: 'Mua hàng',
    },
    {
      key: 'sales',
      icon: <ShoppingOutlined />,
      label: 'Bán hàng',
    },
    {
      key: 'debt',
      icon: <BankOutlined />,
      label: 'Công nợ',
    },
    {
      key: 'finance',
      icon: <DollarOutlined />,
      label: 'Quỹ tiền',
    },
    {
      key: 'reports',
      icon: <BarChartOutlined />,
      label: 'Báo cáo',
    },
    {
      key: 'import',
      icon: <DatabaseOutlined />,
      label: 'Import Excel',
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Cài đặt',
    },
  ];

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'products':
        return <ProductsPage />;
      case 'customers':
        return <CustomersPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'carriers':
        return <CarriersPage />;
      case 'employees':
        return <EmployeesPage />;
      case 'import':
        return <ImportPage />;
      case 'purchase':
        return <PurchaseOrderPage />;
      case 'sales':
        return <SalesOrderPage />;
      case 'debt':
        return <DebtPage />;
      case 'finance':
        return <CashPage />;
      case 'reports':
        return <ReportsPage />;
      default:
        return (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Title level={3}>🚧 Đang phát triển...</Title>
            <p>Module này sẽ sớm được hoàn thiện!</p>
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        <Spin size="large" tip="Đang khởi tạo..." />
      </div>
    );
  }

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#1890ff',
          borderRadius: 6,
        },
      }}
    >
      <Layout style={{ minHeight: '100vh' }}>
        <Sider 
          collapsible 
          collapsed={collapsed} 
          onCollapse={setCollapsed}
          theme="light"
          width={220}
        >
          <div style={{ 
            height: 64, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            borderBottom: '1px solid #f0f0f0'
          }}>
            <Title level={4} style={{ margin: 0, color: '#1890ff' }}>
              {collapsed ? 'VLXD' : '🏗️ VLXD Manager'}
            </Title>
          </div>
          <Menu
            mode="inline"
            selectedKeys={[currentPage]}
            defaultOpenKeys={['master']}
            items={menuItems}
            onClick={({ key }) => setCurrentPage(key as PageKey)}
            style={{ borderRight: 0 }}
          />
        </Sider>
        <Layout>
          <Header style={{ 
            background: '#fff', 
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f0f0f0'
          }}>
            <Title level={4} style={{ margin: 0 }}>
              Showroom Trường Thịnh - Vật liệu xây dựng
            </Title>
            <span style={{ color: '#888' }}>
              {dayjs().format('dddd, DD/MM/YYYY')}
            </span>
          </Header>
          <Content style={{ 
            margin: 16, 
            padding: 24, 
            background: '#fff',
            borderRadius: 8,
            minHeight: 280,
            overflow: 'auto'
          }}>
            {renderPage()}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}

export default App;
