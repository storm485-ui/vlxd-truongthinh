import { useEffect, useState } from 'react';
import { Card, Table, Typography, DatePicker, Row, Col, Statistic, Space, Tabs } from 'antd';
import { 
  ShoppingCartOutlined, DollarOutlined, 
  RiseOutlined, FallOutlined, BankOutlined 
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { getDatabase } from '../../database';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface Summary {
  total_sales: number;
  total_purchases: number;
  total_profit: number;
  total_receivable: number;
  total_payable: number;
  cash_balance: number;
}

interface SalesByProduct {
  product_code: string;
  product_name: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
}

interface SalesByEmployee {
  employee_name: string;
  order_count: number;
  revenue: number;
}

interface InventoryStock {
  product_code: string;
  product_name: string;
  base_unit: string;
  quantity: number;
  total_value: number;
}

function ReportsPage() {
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf('month'),
    dayjs().endOf('month')
  ]);
  const [summary, setSummary] = useState<Summary>({
    total_sales: 0, total_purchases: 0, total_profit: 0,
    total_receivable: 0, total_payable: 0, cash_balance: 0
  });
  const [salesByProduct, setSalesByProduct] = useState<SalesByProduct[]>([]);
  const [salesByEmployee, setSalesByEmployee] = useState<SalesByEmployee[]>([]);
  const [inventory, setInventory] = useState<InventoryStock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [dateRange]);

  async function loadData() {
    setLoading(true);
    try {
      const db = await getDatabase();
      const [startDate, endDate] = dateRange;
      const start = startDate.format('YYYY-MM-DD');
      const end = endDate.format('YYYY-MM-DD');
      
      // Summary
      const salesTotal = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(final_amount), 0) as total FROM sales_orders WHERE order_date BETWEEN ? AND ? AND status = 'COMPLETED'",
        [start, end]
      );
      
      const purchaseTotal = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(final_amount), 0) as total FROM purchase_orders WHERE order_date BETWEEN ? AND ? AND status = 'COMPLETED'",
        [start, end]
      );
      
      const profitTotal = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(soi.profit), 0) as total FROM sales_order_items soi JOIN sales_orders so ON soi.sales_order_id = so.id WHERE so.order_date BETWEEN ? AND ? AND so.status = 'COMPLETED'",
        [start, end]
      );
      
      const receivableTotal = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(balance), 0) as total FROM receivables"
      );
      
      const payableTotal = await db.select<{ total: number }[]>(
        "SELECT COALESCE(SUM(balance), 0) as total FROM payables"
      );
      
      const cashTotal = await db.select<{ total_in: number; total_out: number }[]>(
        "SELECT COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN amount ELSE 0 END), 0) as total_in, COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN amount ELSE 0 END), 0) as total_out FROM cash_transactions"
      );
      
      setSummary({
        total_sales: salesTotal[0]?.total || 0,
        total_purchases: purchaseTotal[0]?.total || 0,
        total_profit: profitTotal[0]?.total || 0,
        total_receivable: receivableTotal[0]?.total || 0,
        total_payable: payableTotal[0]?.total || 0,
        cash_balance: (cashTotal[0]?.total_in || 0) - (cashTotal[0]?.total_out || 0),
      });
      
      // Sales by product
      const productSales = await db.select<SalesByProduct[]>(`
        SELECT p.code as product_code, p.name as product_name,
               SUM(soi.quantity) as quantity,
               SUM(soi.amount) as revenue,
               SUM(soi.unit_cost * soi.quantity) as cost,
               SUM(soi.profit) as profit
        FROM sales_order_items soi
        JOIN sales_orders so ON soi.sales_order_id = so.id
        JOIN products p ON soi.product_id = p.id
        WHERE so.order_date BETWEEN ? AND ? AND so.status = 'COMPLETED'
        GROUP BY p.id
        ORDER BY revenue DESC
        LIMIT 20
      `, [start, end]);
      setSalesByProduct(productSales);
      
      // Sales by employee
      const employeeSales = await db.select<SalesByEmployee[]>(`
        SELECT COALESCE(e.name, 'Không xác định') as employee_name,
               COUNT(so.id) as order_count,
               SUM(so.final_amount) as revenue
        FROM sales_orders so
        LEFT JOIN employees e ON so.employee_id = e.id
        WHERE so.order_date BETWEEN ? AND ? AND so.status = 'COMPLETED'
        GROUP BY so.employee_id
        ORDER BY revenue DESC
      `, [start, end]);
      setSalesByEmployee(employeeSales);
      
      // Inventory
      const inventoryData = await db.select<InventoryStock[]>(`
        SELECT p.code as product_code, p.name as product_name, p.base_unit,
               COALESCE(SUM(il.quantity_remaining), 0) as quantity,
               COALESCE(SUM(il.quantity_remaining * il.unit_cost), 0) as total_value
        FROM products p
        LEFT JOIN inventory_lots il ON p.id = il.product_id
        GROUP BY p.id
        HAVING quantity > 0
        ORDER BY total_value DESC
      `);
      setInventory(inventoryData);
      
    } catch (error) {
      console.error('Report error:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatNumber = (v: number) => new Intl.NumberFormat('vi-VN').format(v);

  const productColumns = [
    { title: 'Mã SP', dataIndex: 'product_code', width: 100 },
    { title: 'Tên sản phẩm', dataIndex: 'product_name', ellipsis: true },
    { title: 'SL bán', dataIndex: 'quantity', width: 80, align: 'right' as const, render: (v: number) => formatNumber(v) },
    { title: 'Doanh thu', dataIndex: 'revenue', width: 130, align: 'right' as const, render: (v: number) => formatNumber(v) },
    { title: 'Giá vốn', dataIndex: 'cost', width: 130, align: 'right' as const, render: (v: number) => formatNumber(v) },
    { title: 'Lợi nhuận', dataIndex: 'profit', width: 130, align: 'right' as const, render: (v: number) => <Text type={v >= 0 ? 'success' : 'danger'}>{formatNumber(v)}</Text> },
  ];

  const employeeColumns = [
    { title: 'Nhân viên', dataIndex: 'employee_name' },
    { title: 'Số đơn', dataIndex: 'order_count', width: 100, align: 'right' as const },
    { title: 'Doanh thu', dataIndex: 'revenue', width: 150, align: 'right' as const, render: (v: number) => formatNumber(v) },
  ];

  const inventoryColumns = [
    { title: 'Mã SP', dataIndex: 'product_code', width: 100 },
    { title: 'Tên sản phẩm', dataIndex: 'product_name', ellipsis: true },
    { title: 'ĐVT', dataIndex: 'base_unit', width: 80 },
    { title: 'Tồn kho', dataIndex: 'quantity', width: 100, align: 'right' as const, render: (v: number) => formatNumber(v) },
    { title: 'Giá trị', dataIndex: 'total_value', width: 150, align: 'right' as const, render: (v: number) => formatNumber(v) },
  ];

  const totalInventoryValue = inventory.reduce((sum, i) => sum + i.total_value, 0);

  const tabItems = [
    {
      key: 'product',
      label: '📦 Doanh thu theo SP',
      children: <Table columns={productColumns} dataSource={salesByProduct} rowKey="product_code" loading={loading} size="small" pagination={false} />,
    },
    {
      key: 'employee',
      label: '👤 Doanh thu theo NV',
      children: <Table columns={employeeColumns} dataSource={salesByEmployee} rowKey="employee_name" loading={loading} size="small" pagination={false} />,
    },
    {
      key: 'inventory',
      label: `📊 Tồn kho (${formatNumber(totalInventoryValue)} VND)`,
      children: <Table columns={inventoryColumns} dataSource={inventory} rowKey="product_code" loading={loading} size="small" pagination={{ pageSize: 20 }} />,
    },
  ];

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>📈 Báo cáo kinh doanh</Title>
          <Space>
            <Text>Kỳ báo cáo:</Text>
            <RangePicker 
              value={dateRange}
              onChange={(dates) => dates && setDateRange([dates[0]!, dates[1]!])}
              format="DD/MM/YYYY"
            />
          </Space>
        </div>

        <Row gutter={16}>
          <Col span={4}>
            <Statistic 
              title="Doanh thu" 
              value={summary.total_sales} 
              prefix={<ShoppingCartOutlined />}
              valueStyle={{ color: '#1890ff', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
          <Col span={4}>
            <Statistic 
              title="Mua hàng" 
              value={summary.total_purchases}
              prefix={<FallOutlined />}
              valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
          <Col span={4}>
            <Statistic 
              title="Lợi nhuận" 
              value={summary.total_profit}
              prefix={<RiseOutlined />}
              valueStyle={{ color: summary.total_profit >= 0 ? '#52c41a' : '#ff4d4f', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
          <Col span={4}>
            <Statistic 
              title="Phải thu" 
              value={summary.total_receivable}
              prefix={<DollarOutlined />}
              valueStyle={{ color: '#faad14', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
          <Col span={4}>
            <Statistic 
              title="Phải trả" 
              value={summary.total_payable}
              prefix={<DollarOutlined />}
              valueStyle={{ color: '#ff7a45', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
          <Col span={4}>
            <Statistic 
              title="Tiền mặt" 
              value={summary.cash_balance}
              prefix={<BankOutlined />}
              valueStyle={{ color: '#722ed1', fontSize: 16 }}
              formatter={(v) => formatNumber(Number(v))}
            />
          </Col>
        </Row>
      </Card>

      <Card>
        <Tabs items={tabItems} />
      </Card>
    </div>
  );
}

export default ReportsPage;
