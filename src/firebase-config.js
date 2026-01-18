// firebase-config.js
// Firebase 配置文件
// 需要替换为您自己的 Firebase 项目配置

import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

// TODO: 请替换为您的 Firebase 配置
// 获取配置信息：Firebase Console -> 项目设置 -> 您的应用 -> 配置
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

// 初始化 Realtime Database
export const database = getDatabase(app);
