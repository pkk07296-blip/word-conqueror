import React, { useState, useEffect } from 'react';
import { testFirebaseConnection, checkFirebaseConfig } from './utils/firebaseTest';

const FirebaseTestComponent = () => {
  const [testResult, setTestResult] = useState(null);
  const [configResult, setConfigResult] = useState(null);

  useEffect(() => {
    // 检查配置
    const configCheck = checkFirebaseConfig();
    setConfigResult(configCheck);
  }, []);

  const runFirebaseTest = async () => {
    setTestResult({ status: 'running', message: '正在测试 Firebase 连接...' });
    
    try {
      const result = await testFirebaseConnection();
      setTestResult({
        status: result.success ? 'success' : 'error',
        message: result.message
      });
    } catch (error) {
      setTestResult({
        status: 'error',
        message: `测试失败: ${error.message}`
      });
    }
  };

  return (
    <div style={{
      padding: '20px',
      backgroundColor: '#f0f0f0',
      borderRadius: '8px',
      margin: '20px',
      fontFamily: 'Arial, sans-serif'
    }}>
      <h2>Firebase 连接测试</h2>
      
      <div style={{
        marginBottom: '20px',
        padding: '15px',
        backgroundColor: configResult?.valid ? '#e8f5e8' : '#ffebee',
        borderRadius: '4px',
        border: `1px solid ${configResult?.valid ? '#4caf50' : '#f44336'}`
      }}>
        <h3>配置状态</h3>
        <p style={{
          color: configResult?.valid ? '#2e7d32' : '#c62828',
          fontWeight: 'bold'
        }}>
          {configResult?.message}
        </p>
      </div>

      <button 
        onClick={runFirebaseTest}
        style={{
          padding: '10px 20px',
          fontSize: '16px',
          backgroundColor: '#2196f3',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          marginRight: '10px'
        }}
      >
        运行连接测试
      </button>

      {testResult && (
        <div style={{
          marginTop: '20px',
          padding: '15px',
          backgroundColor: testResult.status === 'success' ? '#e8f5e8' : 
                          testResult.status === 'error' ? '#ffebee' : '#e3f2fd',
          borderRadius: '4px',
          border: `1px solid ${testResult.status === 'success' ? '#4caf50' : 
                           testResult.status === 'error' ? '#f44336' : '#2196f3'}`
        }}>
          <h3>测试结果</h3>
          <p style={{
            color: testResult.status === 'success' ? '#2e7d32' : 
                   testResult.status === 'error' ? '#c62828' : '#1565c0',
            fontWeight: 'bold'
          }}>
            {testResult.message}
          </p>
        </div>
      )}
    </div>
  );
};

export default FirebaseTestComponent;
