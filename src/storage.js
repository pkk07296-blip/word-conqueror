// storage.js
// 使用 Firebase Realtime Database 实现跨设备数据同步

import { ref, get, set } from 'firebase/database';
import { database } from './firebase-config';

const DB_KEY = 'wc_v35_db';

// 本地缓存（用于离线支持）
let localCache = null;

/**
 * 从 Firebase 获取所有用户数据
 */
const getUsersFromFirebase = async () => {
  console.log('🔍 开始从 Firebase 获取数据...');
  try {
    const dbRef = ref(database, DB_KEY);
    console.log('📡 连接到 Firebase:', dbRef);
    
    const snapshot = await get(dbRef);
    console.log('📥 Firebase 返回结果:', snapshot.exists());
    
    let data = {};
    if (snapshot.exists()) {
      data = snapshot.val() || {};
      console.log('✅ Firebase 数据获取成功，包含', Object.keys(data).length, '个用户');
      // 更新本地缓存
      localCache = data;
      // 同时更新 localStorage
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      console.log('💾 本地存储已更新');
      return data;
    }
    console.log('⚠️ Firebase 中没有数据，尝试从本地读取');
    // 如果 Firebase 中没有数据，尝试从 localStorage 读取并同步到 Firebase
    try {
      const localData = localStorage.getItem(DB_KEY);
      if (localData) {
        data = JSON.parse(localData) || {};
        console.log('📤 从本地读取到', Object.keys(data).length, '个用户，正在同步到 Firebase');
        // 将 localStorage 数据同步到 Firebase
        await set(dbRef, data);
        console.log('✅ 本地数据已同步到 Firebase');
        localCache = data;
        return data;
      }
      console.log('ℹ️ 本地存储中也没有数据');
    } catch (e) {
      console.error('❌ localStorage 读取错误:', e);
    }
    return {};
  } catch (error) {
    console.error('❌ Firebase 读取错误:', error.code, error.message);
    // 如果 Firebase 失败，尝试使用本地缓存
    if (localCache) {
      console.log('⚠️ 使用本地缓存，包含', Object.keys(localCache).length, '个用户');
      return localCache;
    }
    // 如果本地缓存也没有，尝试从 localStorage 读取
    try {
      const localData = localStorage.getItem(DB_KEY);
      if (localData) {
        const parsedData = JSON.parse(localData);
        console.log('⚠️ 使用 localStorage 数据，包含', Object.keys(parsedData).length, '个用户');
        return parsedData;
      }
      console.log('⚠️ 所有数据源都没有数据');
    } catch (e) {
      console.error('❌ localStorage 读取错误:', e);
    }
    return {};
  }
};

/**
 * 保存数据到 Firebase
 */
const saveToFirebase = async (data) => {
  console.log('💾 开始保存数据到 Firebase...');
  try {
    const dbRef = ref(database, DB_KEY);
    console.log('📡 连接到 Firebase 进行保存:', dbRef);
    
    await set(dbRef, data);
    console.log('✅ 数据保存到 Firebase 成功，包含', Object.keys(data).length, '个用户');
    
    // 更新本地缓存
    localCache = data;
    // 同时保存到 localStorage 作为离线备份
    localStorage.setItem(DB_KEY, JSON.stringify(data));
    console.log('💾 本地存储已更新');
    return true;
  } catch (error) {
    console.error('❌ Firebase 保存错误:', error.code, error.message);
    // 如果 Firebase 失败，至少保存到 localStorage
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      console.log('⚠️ Firebase 保存失败，但已保存到本地存储');
    } catch (e) {
      console.error('❌ localStorage 保存失败:', e);
    }
    return false;
  }
};

/**
 * 获取所有用户数据（同步版本，使用缓存）
 */
export const getAllUsers = () => {
  // 从 localStorage 读取最新数据，确保多设备同步
  try {
    const data = localStorage.getItem(DB_KEY);
    if (data) {
      const parsedData = JSON.parse(data);
      // 更新本地缓存
      localCache = parsedData;
      return parsedData || {};
    }
  } catch (e) {
    console.error('getAllUsers localStorage 读取错误:', e);
  }
  
  // 如果 localStorage 读取失败，使用现有缓存
  if (localCache) {
    return localCache;
  }
  
  return {};
};

/**
 * 初始化：从 Firebase 加载数据
 * 优化离线处理：优先使用本地存储，然后异步从 Firebase 获取最新数据
 */
export const initializeStorage = async () => {
  console.log('🚀 开始初始化存储...');
  
  // 1. 优先从 localStorage 加载数据，确保快速启动
  try {
    const localData = localStorage.getItem(DB_KEY);
    if (localData) {
      const parsedData = JSON.parse(localData);
      console.log('⚡ 优先从 localStorage 加载数据，包含', Object.keys(parsedData).length, '个用户');
      localCache = parsedData;
      
      // 2. 异步从 Firebase 获取最新数据，不阻塞初始化
      setTimeout(async () => {
        try {
          console.log('🔄 异步从 Firebase 获取最新数据...');
          await getUsersFromFirebase();
          console.log('✅ Firebase 数据已更新到本地缓存');
        } catch (error) {
          console.log('⚠️ 异步获取 Firebase 数据失败，继续使用本地数据');
        }
      }, 0);
      
      return parsedData;
    }
  } catch (e) {
    console.error('❌ localStorage 读取错误:', e);
  }
  
  // 3. 如果 localStorage 没有数据，尝试从 Firebase 获取
  console.log('📡 从 Firebase 加载初始数据...');
  const data = await getUsersFromFirebase();
  localCache = data;
  return data;
};

/**
 * 验证登录并返回用户数据
 */
export const loginUser = async (username, password) => {
  console.log('🔑 开始登录:', username);
  
  // 1. 优先从本地存储检查用户，确保快速登录
  try {
    const localDb = getAllUsers();
    const localUser = localDb[username];
    if (localUser && localUser.password === password) {
      console.log('⚡ 优先从本地存储登录成功:', username);
      
      // 2. 异步从 Firebase 获取最新数据并更新，不阻塞登录
      setTimeout(async () => {
        try {
          console.log('� 异步从 Firebase 获取最新数据...');
          const dbRef = ref(database, DB_KEY);
          const snapshot = await get(dbRef);
          
          let firebaseDb = {};
          if (snapshot.exists()) {
            firebaseDb = snapshot.val() || {};
          }
          
          // 检查 Firebase 中是否有更新的数据
          const firebaseUser = firebaseDb[username];
          if (firebaseUser) {
            // 如果 Firebase 数据更新，将其同步到本地
            console.log('� Firebase 中有更新的数据，正在同步到本地...');
            localCache = firebaseDb;
            localStorage.setItem(DB_KEY, JSON.stringify(firebaseDb));
          } else {
            // 如果 Firebase 中没有该用户，将本地用户同步到 Firebase
            console.log('📤 将本地用户数据同步到 Firebase...');
            const updatedDb = { ...firebaseDb, [username]: localUser };
            await saveToFirebase(updatedDb);
          }
        } catch (error) {
          console.log('⚠️ 异步同步到 Firebase 失败，继续使用本地数据');
        }
      }, 0);
      
      return localUser.data;
    }
  } catch (e) {
    console.error('❌ 本地存储登录失败:', e);
  }
  
  // 3. 如果本地存储没有找到用户，尝试从 Firebase 获取
  try {
    console.log('📡 从 Firebase 获取用户数据...');
    const dbRef = ref(database, DB_KEY);
    const snapshot = await get(dbRef);
    
    let firebaseDb = {};
    if (snapshot.exists()) {
      firebaseDb = snapshot.val() || {};
    }
    
    const user = firebaseDb[username];
    if (user && user.password === password) {
      console.log('✅ 从 Firebase 登录成功:', username);
      
      // 更新本地缓存和存储
      localCache = firebaseDb;
      localStorage.setItem(DB_KEY, JSON.stringify(firebaseDb));
      
      return user.data;
    }
  } catch (error) {
    console.error('❌ Firebase 登录失败:', error.code, error.message);
  }
  
  console.log('❌ 用户', username, '在所有数据源中都不存在');
  return null;
};

/**
 * 注册新用户（异步）
 */
export const registerUser = async (username, password) => {
  console.log('📝 开始注册用户:', username);
  
  // 1. 首先检查本地数据中是否已存在该用户
  try {
    const localDb = getAllUsers();
    if (localDb[username]) {
      console.log('❌ 用户', username, '在本地数据中已存在');
      return { success: false, msg: '用户已存在' };
    }
  } catch (e) {
    console.error('❌ 检查本地用户存在性失败:', e);
  }
  
  // 2. 检查 Firebase 中是否已存在该用户（异步，不阻塞注册）
  let firebaseUserExists = false;
  try {
    const firebaseRef = ref(database, DB_KEY + '/' + username);
    const snapshot = await get(firebaseRef);
    if (snapshot.exists()) {
      console.log('❌ 用户', username, '在 Firebase 中已存在');
      firebaseUserExists = true;
      return { success: false, msg: '用户已存在' };
    }
  } catch (error) {
    console.log('⚠️ 检查 Firebase 用户存在性失败，继续使用本地检查结果');
  }
  
  if (firebaseUserExists) {
    return { success: false, msg: '用户已存在' };
  }
  
  // 3. 获取当前最新数据
  let db = {};
  try {
    db = await getUsersFromFirebase();
  } catch (error) {
    // 如果获取 Firebase 数据失败，使用本地数据
    db = getAllUsers();
    console.log('⚠️ 获取 Firebase 数据失败，使用本地数据进行注册');
  }
  
  // 再次检查用户是否存在
  if (db[username]) {
    console.log('❌ 用户', username, '在数据中已存在');
    return { success: false, msg: '用户已存在' };
  }
  
  console.log('✅ 用户', username, '可以注册');

  // 4. 创建新用户
  const newUser = {
    password: password,
    data: {
      wallet: { gold: 0, diamond: 0, cny: 0 },
      unlocked: [],
      learning: {}
    }
  };
  
  const updatedDb = { ...db, [username]: newUser };
  
  // 5. 保存数据
  try {
    await saveToFirebase(updatedDb);
    console.log('🎉 用户', username, '注册成功！');
    return { success: true };
  } catch (error) {
    // 如果 Firebase 保存失败，至少保存到 localStorage
    console.error('❌ 保存到 Firebase 失败，尝试保存到本地存储');
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(updatedDb));
      localCache = updatedDb;
      console.log('✅ 用户', username, '已保存到本地存储，注册成功');
      return { success: true };
    } catch (e) {
      console.error('❌ 本地存储保存失败');
      return { success: false, msg: '注册失败，请检查存储空间' };
    }
  }
};

/**
 * 保存当前用户的游戏进度（异步）
 * 优化离线处理：确保数据至少保存到本地存储
 */
export const saveUserData = async (username, wallet, unlocked, learning) => {
  if (!username) return;
  
  let db = {};
  
  // 1. 获取当前数据（优先从本地缓存）
  try {
    db = await getUsersFromFirebase();
  } catch (error) {
    // 如果获取 Firebase 数据失败，使用本地数据
    db = getAllUsers();
    console.log('⚠️ 获取 Firebase 数据失败，使用本地数据进行保存');
  }
  
  if (db[username]) {
    // 保留银行数据
    const bankData = db[username].data?.bank;
    db[username].data = { wallet, unlocked, learning, bank: bankData };
    
    // 2. 保存到 Firebase
    try {
      await saveToFirebase(db);
    } catch (error) {
      // 如果 Firebase 保存失败，至少保存到 localStorage
      console.error('❌ Firebase 保存失败，尝试保存到本地存储');
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
        localCache = db;
        console.log('✅ 数据已保存到本地存储');
      } catch (e) {
        console.error('❌ 本地存储保存失败:', e);
      }
    }
  }
};

/**
 * 彻底注销（删除）账号（异步）
 */
export const deleteUserAccount = async (username) => {
  const db = await getUsersFromFirebase();
  if (db[username]) {
    delete db[username];
    await saveToFirebase(db);
    return true;
  }
  return false;
};

/**
 * 保存银行数据（最后更新日期，格式：YYYY-MM-DD）（异步）
 */
export const saveBankData = async (username, lastUpdateDate) => {
  if (!username) return;
  const db = await getUsersFromFirebase();
  if (db[username]) {
    if (!db[username].data.bank) {
      db[username].data.bank = {};
    }
    db[username].data.bank.lastUpdateDate = lastUpdateDate;
    await saveToFirebase(db);
  }
};

/**
 * 获取银行数据
 */
export const getBankData = (username) => {
  if (!username) return null;
  const db = getAllUsers();
  const user = db[username];
  if (user && user.data && user.data.bank) {
    return user.data.bank;
  }
  return null;
};
