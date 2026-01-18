// 手动测试 Firebase 连接和数据写入的脚本
// 您可以在浏览器控制台中运行此脚本进行测试

// 1. 首先确保 Firebase SDK 已加载
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase SDK 未加载');
  throw new Error('Firebase SDK 未加载');
}

// 2. 配置 Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBso-8rZdlO7CLec6-jbaft3rsaC5WgW_w",
  authDomain: "word-conqueror.firebaseapp.com",
  databaseURL: "https://word-conqueror-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "word-conqueror",
  storageBucket: "word-conqueror.firebasestorage.app",
  messagingSenderId: "223859762581",
  appId: "1:223859762581:web:f01712bf9ec03b4027c29c"
};

// 3. 初始化 Firebase
let app;
let database;

async function initFirebase() {
  console.log('🔍 正在初始化 Firebase...');
  try {
    // 检查是否已初始化
    if (!firebase.apps.length) {
      app = firebase.initializeApp(firebaseConfig);
      console.log('✅ Firebase 初始化成功');
    } else {
      app = firebase.app();
      console.log('✅ Firebase 已初始化');
    }
    
    database = firebase.database(app);
    console.log('✅ Realtime Database 初始化成功');
    return true;
  } catch (error) {
    console.error('❌ Firebase 初始化失败:', error.code, error.message);
    return false;
  }
}

// 4. 测试数据写入
async function testDataWrite() {
  console.log('📤 正在测试数据写入...');
  try {
    const testRef = database.ref('wc_v35_db/test_user');
    const testData = {
      password: 'test123',
      data: {
        wallet: { gold: 0, diamond: 0, cny: 0 },
        unlocked: []
      }
    };
    
    await testRef.set(testData);
    console.log('✅ 数据写入成功！');
    return true;
  } catch (error) {
    console.error('❌ 数据写入失败:', error.code, error.message);
    return false;
  }
}

// 5. 测试数据读取
async function testDataRead() {
  console.log('📥 正在测试数据读取...');
  try {
    const testRef = database.ref('wc_v35_db');
    const snapshot = await testRef.once('value');
    
    if (snapshot.exists()) {
      console.log('✅ 数据读取成功！');
      console.log('📊 读取到的数据:', snapshot.val());
      return snapshot.val();
    } else {
      console.log('⚠️ 读取成功，但没有数据');
      return null;
    }
  } catch (error) {
    console.error('❌ 数据读取失败:', error.code, error.message);
    return null;
  }
}

// 6. 完整测试流程
async function runFullTest() {
  console.log('🚀 开始完整的 Firebase 测试...');
  
  // 步骤 1: 初始化 Firebase
  const initSuccess = await initFirebase();
  if (!initSuccess) {
    return;
  }
  
  // 步骤 2: 测试写入
  const writeSuccess = await testDataWrite();
  if (!writeSuccess) {
    return;
  }
  
  // 步骤 3: 测试读取
  const data = await testDataRead();
  if (data) {
    console.log('🎉 所有测试通过！Firebase 连接正常！');
    console.log('📋 数据库中共有', Object.keys(data).length, '个用户');
  } else {
    console.log('⚠️ 测试基本通过，但数据库中没有数据');
  }
}

// 7. 导出函数，方便在控制台中调用
window.firebaseTest = {
  initFirebase,
  testDataWrite,
  testDataRead,
  runFullTest
};

console.log('📝 Firebase 测试脚本已加载！');
console.log('您可以在控制台中运行以下命令进行测试：');
console.log('- window.firebaseTest.runFullTest() - 运行完整测试');
console.log('- window.firebaseTest.testDataWrite() - 仅测试写入');
console.log('- window.firebaseTest.testDataRead() - 仅测试读取');
console.log('- window.firebaseTest.initFirebase() - 仅初始化Firebase');
