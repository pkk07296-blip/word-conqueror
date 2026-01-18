// firebaseTest.js
// Firebase 配置测试工具

import { ref, set, get } from 'firebase/database';
import { database } from '../firebase-config';

/**
 * 测试 Firebase 连接和配置
 */
export const testFirebaseConnection = async () => {
  console.log('🧪 开始测试 Firebase 连接...');
  
  try {
    // 测试写入
    const testRef = ref(database, 'test/connection');
    await set(testRef, {
      timestamp: Date.now(),
      message: 'Firebase 连接测试成功！'
    });
    console.log('✅ Firebase 写入测试成功');
    
    // 测试读取
    const snapshot = await get(testRef);
    if (snapshot.exists()) {
      console.log('✅ Firebase 读取测试成功', snapshot.val());
      
      // 清理测试数据
      await set(testRef, null);
      console.log('✅ 测试数据已清理');
      
      return { success: true, message: 'Firebase 配置正确，连接正常！' };
    } else {
      return { success: false, message: 'Firebase 读取失败' };
    }
  } catch (error) {
    console.error('❌ Firebase 测试失败:', error);
    
    // 提供具体的错误信息
    if (error.code === 'permission-denied') {
      return { 
        success: false, 
        message: '数据库权限被拒绝，请检查 Firebase 数据库规则设置' 
      };
    } else if (error.code === 'unavailable') {
      return { 
        success: false, 
        message: 'Firebase 服务不可用，请检查网络连接和配置信息' 
      };
    } else if (error.message && error.message.includes('API key')) {
      return { 
        success: false, 
        message: 'Firebase API Key 配置错误，请检查 firebase-config.js' 
      };
    }
    
    return { 
      success: false, 
      message: `Firebase 连接失败: ${error.message}` 
    };
  }
};

/**
 * 检查 Firebase 配置是否完整
 */
export const checkFirebaseConfig = () => {
  // 这里不能直接导入 firebaseConfig，所以我们检查 database 对象
  if (!database) {
    return { valid: false, message: 'Firebase database 未初始化' };
  }
  
  return { valid: true, message: 'Firebase 配置已加载' };
};
