// 简单的 Firebase 连接测试脚本
const { initializeApp } = require('firebase/app');
const { getDatabase, ref, set, get } = require('firebase/database');

// Firebase 配置
const firebaseConfig = {
  apiKey: "AIzaSyBso-8rZdlO7CLec6-jbaft3rsaC5WgW_w",
  authDomain: "word-conqueror.firebaseapp.com",
  databaseURL: "https://word-conqueror-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "word-conqueror",
  storageBucket: "word-conqueror.firebasestorage.app",
  messagingSenderId: "223859762581",
  appId: "1:223859762581:web:f01712bf9ec03b4027c29c"
};

// 初始化 Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// 测试 Firebase 连接
async function testFirebase() {
  console.log('开始测试 Firebase 连接...');
  
  try {
    // 测试写入操作
    const testRef = ref(database, 'test/connection');
    const testData = {
      timestamp: Date.now(),
      message: 'Firebase 连接测试成功！'
    };
    
    await set(testRef, testData);
    console.log('✅ Firebase 写入测试成功');
    
    // 测试读取操作
    const snapshot = await get(testRef);
    if (snapshot.exists()) {
      console.log('✅ Firebase 读取测试成功');
      console.log('读取到的数据:', snapshot.val());
    } else {
      console.log('❌ Firebase 读取测试失败：数据不存在');
    }
    
    // 清理测试数据
    await set(testRef, null);
    console.log('✅ 测试数据已清理');
    
    console.log('\n🎉 所有 Firebase 测试通过！');
  } catch (error) {
    console.error('❌ Firebase 测试失败:', error);
    console.error('错误代码:', error.code);
    console.error('错误信息:', error.message);
    
    if (error.code === 'permission-denied') {
      console.error('💡 提示：数据库权限被拒绝，请检查 Firebase 数据库规则设置');
    } else if (error.code === 'unavailable') {
      console.error('💡 提示：Firebase 服务不可用，请检查网络连接和配置信息');
    }
  }
}

// 运行测试
testFirebase();
