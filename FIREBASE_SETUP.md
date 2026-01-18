# Firebase 配置说明

## 步骤 1: 创建 Firebase 项目

1. 访问 [Firebase Console](https://console.firebase.google.com/)
2. 点击 "添加项目" 或 "创建项目"
3. 输入项目名称（例如：word-conqueror）
4. 按照提示完成项目创建

## 步骤 2: 启用 Realtime Database

1. 在 Firebase Console 中，点击左侧菜单的 "Realtime Database"
2. 点击 "创建数据库"
3. 选择数据库位置（推荐选择离您最近的区域，如 `asia-east1`）
4. **重要**：选择 "以测试模式启动"（用于开发）
5. 点击 "启用"

## 步骤 3: 获取配置信息

1. 在 Firebase Console 中，点击左侧菜单的 ⚙️ "项目设置"
2. 滚动到 "您的应用" 部分
3. 如果没有应用，点击 "</>" 图标添加 Web 应用
4. 注册应用后，您会看到配置代码，类似于：

```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com/",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

## 步骤 4: 配置应用

1. 打开 `src/firebase-config.js` 文件
2. 将步骤 3 中获取的配置信息替换 `YOUR_API_KEY`、`YOUR_PROJECT_ID` 等占位符
3. 保存文件

## 步骤 5: 配置数据库规则（重要）

在 Firebase Console 的 Realtime Database 页面：

1. 点击 "规则" 标签
2. 将规则修改为（用于开发测试）：

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

**⚠️ 注意**：这是测试规则，允许所有人读写。生产环境应该设置更严格的规则。

3. 点击 "发布"

## 步骤 6: 部署应用

### 在电脑上运行：
```bash
npm start
```

### 在手机上访问：
1. 确保手机和电脑在同一 Wi-Fi 网络
2. 查看终端中的启动信息，找到类似 `http://192.168.x.x:3000` 的本地 IP 地址
3. 在手机浏览器中访问该地址

### 部署到生产环境（可选）：
1. 构建项目：`npm run build`
2. 可以将 `build` 文件夹部署到任何静态托管服务（如 Firebase Hosting、Vercel、Netlify 等）

## 数据同步说明

- ✅ 数据会实时同步到 Firebase 云端
- ✅ 手机和电脑登录同一账号后，数据会自动同步
- ✅ 离线时，应用会使用本地缓存（localStorage）
- ✅ 重新上线后，数据会自动同步

## 故障排除

### 如果遇到 "Firebase: Error (auth/unauthorized-domain)"：
- 在 Firebase Console -> 项目设置 -> 授权网域中添加您的域名

### 如果数据不同步：
- 检查 `firebase-config.js` 中的配置是否正确
- 检查 Firebase Console 中的数据库规则是否正确
- 查看浏览器控制台是否有错误信息

## 安全建议

1. **生产环境**：请修改数据库规则，只允许认证用户访问
2. **API Key**：Firebase API Key 可以在前端使用，但建议设置域名限制
3. **数据库规则**：生产环境应使用类似以下规则：

```json
{
  "rules": {
    "wc_v35_db": {
      "$username": {
        ".read": "$username === auth.uid",
        ".write": "$username === auth.uid"
      }
    }
  }
}
```

（这需要启用 Firebase Authentication）
