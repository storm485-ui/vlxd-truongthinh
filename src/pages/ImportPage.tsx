import { useState } from 'react';
import { Card, Button, Typography, Alert, Space, Progress, List, message } from 'antd';
import { UploadOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { open } from '@tauri-apps/plugin-dialog';
import { importCustomers, importSuppliers, importProducts } from '../utils/excelImport';

const { Title, Text } = Typography;

interface ImportResult {
  type: string;
  success: number;
  errors: string[];
}

function ImportPage() {
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [currentStep, setCurrentStep] = useState('');

  const handleImport = async () => {
    // Open folder dialog
    const selected = await open({
      directory: true,
      title: 'Chọn thư mục chứa file Excel (VLEL)',
    });

    if (!selected) return;

    setImporting(true);
    setResults([]);
    const newResults: ImportResult[] = [];

    try {
      // Import customers
      setCurrentStep('Đang import khách hàng...');
      try {
        const customerResult = await importCustomers(`${selected}/Cong_no_khach_hang.xlsx`);
        newResults.push({ type: 'Khách hàng', success: customerResult.success, errors: customerResult.errors });
      } catch (error) {
        newResults.push({ type: 'Khách hàng', success: 0, errors: [`Lỗi: ${error}`] });
      }

      // Import suppliers
      setCurrentStep('Đang import nhà cung cấp...');
      try {
        const supplierResult = await importSuppliers(`${selected}/Cong_no_nha_cung_cap.xlsx`);
        newResults.push({ type: 'Nhà cung cấp', success: supplierResult.success, errors: supplierResult.errors });
      } catch (error) {
        newResults.push({ type: 'Nhà cung cấp', success: 0, errors: [`Lỗi: ${error}`] });
      }

      // Import products
      setCurrentStep('Đang import hàng hóa...');
      try {
        const productResult = await importProducts(`${selected}/Tong_hop_nhap_xuat_ton_kho (2).xlsx`);
        newResults.push({ type: 'Hàng hóa', success: productResult.success, errors: productResult.errors });
      } catch (error) {
        newResults.push({ type: 'Hàng hóa', success: 0, errors: [`Lỗi: ${error}`] });
      }

      setResults(newResults);
      message.success('Hoàn thành import!');
    } catch (error) {
      message.error(`Lỗi: ${error}`);
    } finally {
      setImporting(false);
      setCurrentStep('');
    }
  };

  const totalSuccess = results.reduce((sum, r) => sum + r.success, 0);
  const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);

  return (
    <div>
      <Title level={3}>📥 Import dữ liệu từ Excel</Title>
      
      <Card style={{ marginBottom: 16 }}>
        <Alert
          message="Hướng dẫn"
          description={
            <div>
              <p>Chọn thư mục <strong>VLEL</strong> chứa các file Excel:</p>
              <ul>
                <li><code>Cong_no_khach_hang.xlsx</code> - Danh sách khách hàng</li>
                <li><code>Cong_no_nha_cung_cap.xlsx</code> - Danh sách NCC</li>
                <li><code>Tong_hop_nhap_xuat_ton_kho (2).xlsx</code> - Hàng hóa & tồn kho</li>
              </ul>
            </div>
          }
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <Space>
          <Button 
            type="primary" 
            icon={<UploadOutlined />} 
            size="large"
            onClick={handleImport}
            loading={importing}
          >
            {importing ? currentStep : 'Chọn thư mục và Import'}
          </Button>
        </Space>

        {importing && (
          <Progress percent={30} status="active" style={{ marginTop: 16 }} />
        )}
      </Card>

      {results.length > 0 && (
        <Card title="Kết quả Import">
          <Alert
            message={`Tổng cộng: ${totalSuccess} bản ghi thành công, ${totalErrors} lỗi`}
            type={totalErrors > 0 ? 'warning' : 'success'}
            showIcon
            style={{ marginBottom: 16 }}
          />
          
          <List
            dataSource={results}
            renderItem={(item) => (
              <List.Item>
                <List.Item.Meta
                  avatar={
                    item.errors.length === 0 
                      ? <CheckCircleOutlined style={{ color: 'green', fontSize: 24 }} />
                      : <CloseCircleOutlined style={{ color: 'orange', fontSize: 24 }} />
                  }
                  title={item.type}
                  description={
                    <div>
                      <Text type="success">{item.success} thành công</Text>
                      {item.errors.length > 0 && (
                        <div>
                          <Text type="warning">{item.errors.length} lỗi</Text>
                          <ul style={{ marginTop: 8, color: '#faad14' }}>
                            {item.errors.slice(0, 5).map((err, i) => (
                              <li key={i}>{err}</li>
                            ))}
                            {item.errors.length > 5 && (
                              <li>... và {item.errors.length - 5} lỗi khác</li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        </Card>
      )}
    </div>
  );
}

export default ImportPage;
