import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import WORD_DATA_RAW from './word.json';
import { loginUser, registerUser, saveUserData, deleteUserAccount, saveBankData, getBankData, initializeStorage, getAllUsers } from './storage';
import { testFirebaseConnection } from './utils/firebaseTest';

// 1. 严格校准的角色列表
const AI_LIST = [
  { id: 1, name: 'Unicorn', speed: 18000, gold: 2, diamond: 0, color: '#00e5ff', avatar: '🦄' },
  { id: 2, name: 'Giant', speed: 13000, gold: 3, diamond: 0, color: '#ff9100', avatar: '🗿' },
  { id: 3, name: 'Cerberus', speed: 10000, gold: 3, diamond: 1, color: '#ff1744', avatar: '🐕' },
  { id: 4, name: 'Medusa', speed: 7000, gold: 4, diamond: 1, color: '#d500f9', avatar: '🐍' },
  { id: 5, name: 'Hydras', speed: 5000, gold: 5, diamond: 2, color: '#00e676', avatar: '🐉' },
];

// 2. 词库处理
const WORD_DATABASE = WORD_DATA_RAW.map((item, index) => {
  const WORDS_PER_MODULE = Math.ceil(WORD_DATA_RAW.length / 72);
  const absModuleId = Math.floor(index / WORDS_PER_MODULE) + 1;
  return {
    en: item.A?.trim() || "",
    phonetic: item.B?.trim() || "",
    cn: item.C?.trim() || "",
    absModuleId: absModuleId > 72 ? 72 : absModuleId
  };
}).filter(w => w.en);

function App() {
  // --- 核心状态 ---
  const [currentUser, setCurrentUser] = useState(null);
  const [authMode, setAuthMode] = useState('LOGIN');
  const [authForm, setAuthForm] = useState({ user: '', pass: '' });
  const [wallet, setWallet] = useState({ gold: 0, diamond: 0, cny: 0 });
  const [unlockedModules, setUnlockedModules] = useState([]);
  const [learning, setLearning] = useState({}); // 存储每个模块的学习进度
  const [screen, setScreen] = useState('AUTH'); 
  const [activeModuleId, setActiveModuleId] = useState(1);
  const [learningPool, setLearningPool] = useState([]);
  const [masteredCount, setMasteredCount] = useState(0);
  const [totalInModule, setTotalInModule] = useState(0);
  const [currentAI, setCurrentAI] = useState(null);
  const [battleMode, setBattleMode] = useState(null);
  const [currentWord, setCurrentWord] = useState(null);
  const [userInput, setUserInput] = useState('');
  const [scores, setScores] = useState({ p: 0, a: 0 });
  const [timeLeft, setTimeLeft] = useState(0);
  const [maxTime, setMaxTime] = useState(1);
  const [feedback, setFeedback] = useState(''); 
  const timerRef = useRef(null);
  const lastBankCheckRef = useRef(null);

  // --- 初始化 Firebase 存储和自动登录 ---
  useEffect(() => {
    // 初始化存储并测试 Firebase 连接
    const init = async () => {
      try {
        await initializeStorage();
        
        // 测试 Firebase 连接（仅在开发模式下）
        if (process.env.NODE_ENV === 'development') {
          const testResult = await testFirebaseConnection();
          if (testResult.success) {
            console.log('✅', testResult.message);
          } else {
            console.warn('⚠️ Firebase 配置可能有问题:', testResult.message);
            console.log('💡 提示：请查看 FIREBASE_快速配置指南.md 了解如何配置 Firebase');
          }
        }
        
        // 自动登录功能
        const savedUser = localStorage.getItem('wc_current_user');
        const savedPass = localStorage.getItem('wc_current_pass');
        if (savedUser && savedPass) {
          const userData = await loginUser(savedUser, savedPass);
          if (userData) {
            setCurrentUser(savedUser);
            setWallet(userData.wallet || { gold: 0, diamond: 0, cny: 0 });
            setUnlockedModules(userData.unlocked || []);
            setLearning(userData.learning || {});
            setScreen('HOME');
          }
        }
      } catch (err) {
        console.error('Firebase 初始化失败:', err);
        // 如果是配置问题，给出友好提示
        if (err.message && err.message.includes('API key')) {
          console.warn('⚠️ 请检查 firebase-config.js 中的配置信息是否正确');
        }
      }
    };
    
    init();
  }, []);

  // --- 3. 持久化逻辑 ---
  useEffect(() => {
    if (currentUser) {
      // 保留银行数据
      const bankData = getBankData(currentUser);
      const saveData = async () => {
        if (bankData) {
          const db = getAllUsers();
          if (db[currentUser]) {
            db[currentUser].data = { wallet, unlocked: unlockedModules, learning, bank: bankData };
            // 直接调用 saveToFirebase，但这里我们用 saveUserData 更安全
            await saveUserData(currentUser, wallet, unlockedModules, learning);
          } else {
            await saveUserData(currentUser, wallet, unlockedModules, learning);
          }
        } else {
          await saveUserData(currentUser, wallet, unlockedModules, learning);
        }
      };
      saveData();
    }
  }, [wallet, unlockedModules, learning, currentUser]);

  // --- 银行系统逻辑 ---
  // 获取当前日期字符串（以6:00为基准，即6:00后算新的一天）
  const getCurrentBankDate = () => {
    const now = new Date();
    const today6AM = new Date(now);
    today6AM.setHours(6, 0, 0, 0, 0);
    
    // 如果当前时间还没到今天的6点，则算作昨天
    if (now.getTime() < today6AM.getTime()) {
      today6AM.setDate(today6AM.getDate() - 1);
    }
    
    // 返回日期字符串（YYYY-MM-DD）
    return today6AM.toISOString().split('T')[0];
  };

  // 计算应该生成的金币数量
  const calculateBankEarnings = useCallback(() => {
    if (!currentUser || wallet.diamond === 0) return 0;
    
    const bankData = getBankData(currentUser);
    const currentBankDate = getCurrentBankDate();
    
    // 如果没有银行数据，使用当前日期作为首次记录，不产生收益
    if (!bankData || !bankData.lastUpdateDate) {
      return 0;
    }
    
    const lastUpdateDate = bankData.lastUpdateDate;
    
    // 如果日期相同，说明今天已经更新过，不产生新收益
    if (lastUpdateDate === currentBankDate) {
      return 0;
    }
    
    // 计算日期差（天数）
    const lastDate = new Date(lastUpdateDate);
    const currentDate = new Date(currentBankDate);
    const daysDiff = Math.floor((currentDate.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000));
    
    // 每个钻石每天生成2金币
    // 注意：这里使用的是当前钻石数量，因为收益是按当前钻石数计算的
    const earnings = daysDiff * wallet.diamond * 2;
    
    return Math.max(0, earnings);
  }, [currentUser, wallet.diamond]);

  // 更新银行收益
  const updateBankEarnings = useCallback(async () => {
    const earnings = calculateBankEarnings();
    if (earnings > 0) {
      setWallet(w => ({ ...w, gold: w.gold + earnings }));
      // 更新银行数据：记录当前日期
      const currentBankDate = getCurrentBankDate();
      await saveBankData(currentUser, currentBankDate);
      return earnings;
    }
    // 即使没有收益，也要更新日期（首次访问时初始化）
    if (currentUser) {
      const bankData = getBankData(currentUser);
      if (!bankData || !bankData.lastUpdateDate) {
        const currentBankDate = getCurrentBankDate();
        await saveBankData(currentUser, currentBankDate);
      }
    }
    return 0;
  }, [currentUser, calculateBankEarnings]);

  // 访问银行时自动更新收益
  const handleBankEnter = async () => {
    const earnings = await updateBankEarnings();
    if (earnings > 0) {
      alert(`银行收益到账！获得 ${earnings} 金币！`);
    }
    setScreen('BANK');
  };

  // 定时检查银行收益（每分钟检查一次，在6:00时自动更新）
  useEffect(() => {
    if (!currentUser) return;
    
    // 初始化上次检查日期
    if (!lastBankCheckRef.current) {
      lastBankCheckRef.current = getCurrentBankDate();
    }
    
    const checkInterval = setInterval(() => {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const currentBankDate = getCurrentBankDate();
      
      // 在每天6:00时自动更新（只更新一次）
      if (hours === 6 && minutes === 0 && currentBankDate !== lastBankCheckRef.current) {
        lastBankCheckRef.current = currentBankDate;
        updateBankEarnings().then(earnings => {
          if (earnings > 0 && screen === 'HOME') {
            alert(`银行收益到账！获得 ${earnings} 金币！`);
          }
        });
      }
    }, 60000); // 每分钟检查一次
    
    return () => clearInterval(checkInterval);
  }, [currentUser, updateBankEarnings, screen]);

  // --- 4. 账号操作逻辑 ---
  const handleAuth = async () => {
    const { user, pass } = authForm;
    if (!user || !pass) return;

    if (authMode === 'REGISTER') {
      const res = await registerUser(user, pass);
      if (res.success) {
        setAuthMode('LOGIN'); 
        alert("注册成功，请登录");
      } else {
        alert(res.msg);
      }
    } else {
      const userData = await loginUser(user, pass);
      if (userData) {
        setCurrentUser(user); 
        setWallet(userData.wallet || { gold: 0, diamond: 0, cny: 0 });
        setUnlockedModules(userData.unlocked || []); 
        setLearning(userData.learning || {});
        setScreen('HOME');
        
        // 保存登录信息到 localStorage，实现自动登录
        localStorage.setItem('wc_current_user', user);
        localStorage.setItem('wc_current_pass', pass);
      } else {
        alert("用户名或密码不匹配");
      }
    }
  };

  const handlePermanentDelete = async () => {
    const confirmFirst = window.confirm("⚠️ 确定要注销账号吗？这将永久删除您的所有金币、钻石和过关记录！");
    if (confirmFirst) {
      const confirmSecond = window.confirm("最后确认：此操作不可恢复，确定删除吗？");
      if (confirmSecond) {
        await deleteUserAccount(currentUser); 
        setCurrentUser(null);           
        setWallet({ gold: 0, diamond: 0, cny: 0 }); 
        setUnlockedModules([]);
        setScreen('AUTH');              
        alert("账号已注销，相关数据已清空。");
      }
    }
  };

  // --- 5. 对战引擎逻辑 ---
  const stopTimer = () => { if (timerRef.current) clearInterval(timerRef.current); };
  
  const nextBattleRound = useCallback((ai) => {
    const pool = WORD_DATABASE.filter(w => w.absModuleId === activeModuleId);
    setCurrentWord(pool[Math.floor(Math.random() * pool.length)]);
    setUserInput(''); 
    setMaxTime(ai.speed); 
    setTimeLeft(ai.speed); 
    stopTimer();
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 100) { clearInterval(timerRef.current); return 0; }
        return t - 100;
      });
    }, 100);
  }, [activeModuleId]);

  const handleBattleEnd = useCallback((win) => {
    stopTimer();
    setFeedback(win ? 'correct' : 'wrong');

    setScores(prevScores => {
      const nextScores = { 
        p: prevScores.p + (win ? 1 : 0), 
        a: prevScores.a + (win ? 0 : 1) 
      };

      setTimeout(() => {
        setFeedback('');
        if (nextScores.p >= 4) {
          alert(`挑战成功！获得金币:${currentAI.gold} 钻石:${currentAI.diamond}`);
          setWallet(w => ({ ...w, gold: w.gold + currentAI.gold, diamond: w.diamond + currentAI.diamond }));
          setScores({ p: 0, a: 0 }); setScreen('HOME'); setCurrentAI(null);
        } else if (nextScores.a >= 4) {
          alert("挑战失败！再接再厉。");
          setScores({ p: 0, a: 0 }); setScreen('HOME'); setCurrentAI(null);
        } else {
          nextBattleRound(currentAI);
        }
      }, 600);
      return nextScores;
    });
  }, [currentAI, nextBattleRound]);

  useEffect(() => {
    if (screen === 'ARENA' && timeLeft === 0 && currentWord) {
      handleBattleEnd(false); 
    }
  }, [timeLeft, screen, currentWord, handleBattleEnd]);

  // --- 6. 视图渲染 ---
  // 横屏检测状态
  const [isLandscape, setIsLandscape] = useState(window.innerWidth > window.innerHeight);
  const [showLandscapeHint, setShowLandscapeHint] = useState(true);

  // 监听屏幕旋转
  useEffect(() => {
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
      // 横屏时自动隐藏提示
      if (window.innerWidth > window.innerHeight) {
        setShowLandscapeHint(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="app-container">
      {/* 竖屏提示 */}
      {!isLandscape && showLandscapeHint && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.9)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          color: 'white',
          padding: '20px'
        }}>
          <div style={{
            fontSize: '64px',
            marginBottom: '20px',
            animation: 'rotate 2s infinite'
          }}>📱</div>
          <h2 style={{ fontSize: '24px', marginBottom: '10px' }}>请切换到横屏模式</h2>
          <p style={{ fontSize: '16px', textAlign: 'center', color: 'rgba(255, 255, 255, 0.7)', marginBottom: '30px' }}>
            横屏模式下可以获得更好的学习体验，完整显示长单词
          </p>
          <button 
            onClick={() => setShowLandscapeHint(false)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              color: 'white',
              border: '1px solid white',
              borderRadius: '20px',
              cursor: 'pointer',
              transition: 'all 0.3s'
            }}
            onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.3)'}
            onMouseLeave={(e) => e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.2)'}
          >
            关闭提示
          </button>
          <style>{`
            @keyframes rotate {
              0% { transform: rotate(0deg); }
              50% { transform: rotate(90deg); }
              100% { transform: rotate(0deg); }
            }
          `}</style>
        </div>
      )}
      {/* 全局顶栏：用户信息与资产 */}
      {currentUser && screen === 'HOME' && (
        <div className="global-stats fade-in">
          <div className="user-section">
            <div className="user-pill">👤 {currentUser}</div>
            {/* 仅在首页展示注销按钮 */}
            {screen === 'HOME' && (
              <button className="delete-acc-btn" onClick={handlePermanentDelete}>注销账号</button>
            )}
          </div>
          
          <div className="currency-rack">
            <div className="c-item">🪙 {wallet.gold}</div>
            <div className="c-item">💎 {wallet.diamond}</div>
            <div className="c-item">￥ {wallet.cny}</div>
            <button className="c-btn" onClick={() => setScreen('SHOP')}>交易所</button>
            <button className="c-btn" onClick={handleBankEnter}>银行</button>
            <button className="c-btn logout" onClick={() => {
              // 清除自动登录信息
              localStorage.removeItem('wc_current_user');
              localStorage.removeItem('wc_current_pass');
              setCurrentUser(null); 
              setScreen('AUTH');
            }}>退出</button>
          </div>
        </div>
      )}

      {/* 登录/注册界面 */}
      {screen === 'AUTH' && (
        <div className="auth-screen-fixed">
          <div className="auth-card floating">
            <h1 className="auth-logo">词汇征服者</h1>
            <p className="auth-subtitle">VOCABULARY CONQUEROR</p>
            <div className="input-stack">
              <input 
                type="text" 
                placeholder="用户名" 
                value={authForm.user} 
                onChange={e => setAuthForm(prev => ({...prev, user: e.target.value}))} 
              />
              <input 
                type="password" 
                placeholder="密码" 
                value={authForm.pass} 
                onChange={e => setAuthForm(prev => ({...prev, pass: e.target.value}))} 
              />
            </div>
            <button className="main-action-btn" onClick={handleAuth}>{authMode === 'LOGIN' ? '登 录' : '注 册'}</button>
            <div className="auth-toggle" onClick={() => setAuthMode(authMode === 'LOGIN' ? 'REGISTER' : 'LOGIN')}>
              {authMode === 'LOGIN' ? '没有账号？立即注册' : '已有账号？去登录'}
            </div>
          </div>
        </div>
      )}

      {/* 地图主界面 */}
      {screen === 'HOME' && (
        <div className="map-view fade-in">
          <div className="map-grid">
            {[...Array(24)].map((_, i) => (
              <div key={i} className="unit-container">
                <div className="unit-label">UNIT {i + 1}</div>
                <div className="node-row-30px">
                  {[1, 2, 3].map(m => {
                    const id = i * 3 + m;
                    const isDone = unlockedModules.includes(id);
                    return (
                      <div key={m} className={`node ${isDone ? 'active' : ''}`} onClick={() => {
                        setActiveModuleId(id);
                        if (isDone) { 
                          setScreen('PICK_MODE'); 
                        } else {
                          const words = WORD_DATABASE.filter(w => w.absModuleId === id);
                          setLearningPool([...words].sort(() => Math.random() - 0.5));
                          setTotalInModule(words.length); setMasteredCount(0); setScreen('STUDY');
                        }
                      }}>{isDone ? '⚔️' : '🔒'}</div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 关卡模式选择 */}
      {screen === 'PICK_MODE' && (
        <div className="full-screen-center fade-in">
          <div className="track-layout">
            <h2 className="title-text-glow">UNIT {activeModuleId} 已征服</h2>
            <div className="track-giant-group">
              <button className="track-btn-premium" onClick={() => {
                const words = WORD_DATABASE.filter(w => w.absModuleId === activeModuleId);
                setLearningPool([...words].sort(() => Math.random() - 0.5));
                setTotalInModule(words.length); setMasteredCount(0); setScreen('STUDY');
              }}>
                 <span className="track-sub">LEARN</span>
                 <span className="track-main">再次学习</span>
              </button>
              <button className="track-btn-premium" onClick={() => { setScreen('SELECT'); setCurrentAI(null); }}>
                 <span className="track-sub">ARENA</span>
                 <span className="track-main">竞技对战</span>
              </button>
            </div>
            <button className="ghost-btn" style={{marginTop:'40px'}} onClick={() => setScreen('HOME')}>返回地图</button>
          </div>
        </div>
      )}


{/* 学习模式 */}
 {screen === 'STUDY' && (
<div className="full-screen-center fade-in">
<div className="study-container">
            <div className="study-progress-bar">
              <div className="progress-info">
                <span className="progress-label">UNIT {activeModuleId} 掌握进度</span>
                <span className="progress-count">{masteredCount} / {totalInModule}</span>
              </div>
              <div className="progress-track">
                <div 
                  className="progress-fill" 
                  style={{ width: `${(masteredCount / totalInModule) * 100}%` }}
                ></div>
              </div>
            </div>

            <div className="word-hero-card">
              <div className="word-en-blue">{learningPool[0]?.en}</div>
              <div className="word-ph-yellow">{learningPool[0]?.phonetic}</div>
              <div className="word-cn-large">{learningPool[0]?.cn}</div>
            </div>

            <div className="giant-btn-row">
              <button className="huge-btn danger" onClick={() => {
                const pool = [...learningPool]; 
                const w = pool.shift();
                pool.splice(Math.floor(Math.random() * pool.length), 0, w); 
                setLearningPool(pool);
              }}>不记得</button>
              <button className="huge-btn success" onClick={() => {
                if (learningPool.length <= 1) {
                  // --- 修改逻辑开始 ---
                  if (!unlockedModules.includes(activeModuleId)) {
                    // 如果该模块不在已解锁列表中，说明是首次完成
                    setUnlockedModules(p => [...p, activeModuleId]);
                    setWallet(w => ({ ...w, gold: w.gold + 10 }));
                    alert(`恭喜！完成首次学习，获得 10 金币奖励！`);
                  }
                  // 更新学习进度
                  setLearning(prev => ({
                    ...prev,
                    [activeModuleId]: {
                      completed: true,
                      timestamp: new Date().toISOString()
                    }
                  }));
                  // --- 修改逻辑结束 ---
                  setScreen('HOME');
                } else {
                  setMasteredCount(p => p + 1); 
                  setLearningPool(learningPool.slice(1));
                }
              }}>记住了</button>
            </div>
          </div>
        </div>
      )}


      {/* 对手选择界面 */}
      {screen === 'SELECT' && (
        <div className="full-screen-center fade-in">
          {!currentAI ? (
            <div className="selection-layout">
              <h2 className="title-text-glow">选择对手</h2>
              <div className="ai-horizontal-list">
                {AI_LIST.map(ai => (
                  <div key={ai.id} className="ai-card-premium" onClick={() => setCurrentAI(ai)} style={{"--ai-color": ai.color}}>
                    <div className="ai-icon-big">{ai.avatar}</div>
                    <div className="ai-name-label">{ai.name}</div>
                    <div className="ai-speed-tag" style={{borderColor: ai.color, color: ai.color}}>SPEED: {(ai.speed/1000).toFixed(1)}s</div>
                  </div>
                ))}
              </div>
              <button className="ghost-btn" onClick={() => setScreen('HOME')}>返回地图</button>
            </div>
          ) : (
            <div className="track-layout">
              <h2 className="title-text-glow">选择模式</h2>
              <div className="track-giant-group">
                <button className="track-btn-premium" onClick={() => { setBattleMode('EN'); setScreen('ARENA'); setScores({p:0,a:0}); nextBattleRound(currentAI); }}>
                   <span className="track-sub">MODE 01</span>
                   <span className="track-main">中 → 英</span>
                </button>
                <button className="track-btn-premium" onClick={() => { setBattleMode('CN'); setScreen('ARENA'); setScores({p:0,a:0}); nextBattleRound(currentAI); }}>
                   <span className="track-sub">MODE 02</span>
                   <span className="track-main">英 → 中</span>
                </button>
              </div>
              <button className="ghost-btn" style={{marginTop:'40px'}} onClick={() => setCurrentAI(null)}>重选对手</button>
            </div>
          )}
        </div>
      )}

      {/* 竞技场界面 */}
      {screen === 'ARENA' && currentAI && (
        <div className="arena-stage fade-in">
          <div className="fighter-column">
            <div className="fighter-plate player-plate">
              <div className="fighter-avatar">👤</div>
              <div className="fighter-name">{currentUser}</div>
              <div className="digital-score" style={{fontSize:'48px', color: '#fff'}}>{scores.p}</div>
              <div className="score-pips">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className={`pip ${scores.p > i ? 'active' : ''}`}></div>
                ))}
              </div>
            </div>
          </div>

          <div className="battle-center-piece">
            <div className="timer-system">
              <div className="timer-track">
                <div className={`timer-fill ${timeLeft/maxTime < 0.3 ? 'critical' : ''}`} 
                     style={{ width: `${(timeLeft/maxTime)*100}%` }}></div>
              </div>
            </div>

            <div className={`arena-battle-card ${feedback}`}>
              <div className="battle-word-q">
                {battleMode === 'EN' ? currentWord?.cn : currentWord?.en}
              </div>
              <input 
                autoFocus 
                className="arena-input" 
                value={userInput} 
                onChange={e => setUserInput(e.target.value)}
                onKeyDown={e => {
                  if(e.key === 'Enter') {
                    const ans = userInput.trim();
                    if (ans === "") {
                      handleBattleEnd(false);
                    } else {
                      let correct = battleMode==='EN' 
                        ? ans.toLowerCase() === currentWord.en.toLowerCase() 
                        : currentWord.cn.includes(ans);
                      handleBattleEnd(correct);
                    }
                  }
                }}
                placeholder="TYPE..." 
              />
            </div>
          </div>

          <div className="fighter-column">
            <div className="fighter-plate ai-plate" style={{"--ai-c": currentAI.color}}>
              <div className="fighter-avatar">{currentAI.avatar}</div>
              <div className="fighter-name" style={{color: currentAI.color}}>{currentAI.name}</div>
              <div className="digital-score" style={{fontSize:'48px', color: currentAI.color}}>{scores.a}</div>
              <div className="score-pips">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className={`pip ai-pip ${scores.a > i ? 'active' : ''}`} style={{"--ai-c": currentAI.color}}></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 交易所界面 */}
      {screen === 'SHOP' && (
        <div className="full-screen-center fade-in">
          <div className="shop-layout-premium">
            <h2 className="title-text-glow">交易所</h2>
            <div className="shop-grid-refined">
              <div className="shop-card">
                <div className="shop-card-icon">💎</div>
                <div className="exchange-row">
                  <span className="ex-val">1 💎</span><span className="ex-arrow">→</span><span className="ex-val">2 🪙</span>
                </div>
                <button className="shop-action-btn" onClick={() => wallet.diamond >= 1 && setWallet(v => ({...v, diamond: v.diamond-1, gold: v.gold+2}))}>兑换</button>
              </div>
              <div className="shop-card gold-extract">
                <div className="shop-card-icon">🪙</div>
                <div className="exchange-row">
                  <span className="ex-val">20 🪙</span><span className="ex-arrow">→</span><span className="ex-val-cny">￥ 1</span>
                </div>
                <button className="shop-action-btn" onClick={() => wallet.gold >= 20 && setWallet(v => ({...v, gold: v.gold-20, cny: v.cny+1}))}>提取</button>
              </div>
            </div>
            <button className="ghost-btn" onClick={() => setScreen('HOME')}>返回</button>
          </div>
        </div>
      )}

      {/* 银行界面 */}
      {screen === 'BANK' && (
        <div className="full-screen-center fade-in">
          <div className="shop-layout-premium">
            <h2 className="title-text-glow">🏦 银行</h2>
            <div className="shop-card" style={{marginBottom: '20px', padding: '40px'}}>
              <div className="shop-card-icon" style={{fontSize: '64px', marginBottom: '20px'}}>💎</div>
              <div style={{fontSize: '18px', color: 'rgba(255,255,255,0.7)', marginBottom: '10px'}}>当前钻石数量</div>
              <div style={{fontSize: '48px', fontWeight: '900', color: '#00e5ff', marginBottom: '30px'}}>{wallet.diamond}</div>
              <div className="exchange-row" style={{flexDirection: 'column', gap: '10px'}}>
                <div style={{fontSize: '14px', color: 'rgba(255,255,255,0.5)'}}>收益规则：每个钻石每天自动生成 2 金币</div>
                <div style={{fontSize: '14px', color: 'rgba(255,255,255,0.5)'}}>更新时间：每天凌晨 6:00</div>
              </div>
            </div>
            <div className="shop-card" style={{padding: '30px'}}>
              <div style={{fontSize: '16px', color: 'rgba(255,255,255,0.7)', marginBottom: '15px'}}>今日预计收益</div>
              <div style={{fontSize: '36px', fontWeight: '900', color: '#fbbf24'}}>{wallet.diamond * 2} 🪙</div>
              <div style={{fontSize: '12px', color: 'rgba(255,255,255,0.4)', marginTop: '10px'}}>（当前钻石数 × 2金币/天）</div>
            </div>
            <button className="ghost-btn" onClick={() => setScreen('HOME')} style={{marginTop: '20px'}}>返回</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;