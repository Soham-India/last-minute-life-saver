import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { initAuth, googleSignIn, getAccessToken, logout } from './lib/auth';
import { addToCalendar } from './lib/calendar';
import { ScheduleResponse, Task } from './types';
import { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  
  const [prompt, setPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [pushedTasks, setPushedTasks] = useState<Set<number>>(new Set());
  const [isPushing, setIsPushing] = useState(false);
  const [pushSuccess, setPushSuccess] = useState(false);

  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setUser(user);
        setToken(token);
        setNeedsAuth(false);
        setLoginError(null);
      },
      () => setNeedsAuth(true)
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error('Login failed:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setLoginError('The login popup was closed. Please try again. If it continues to fail, try opening this app in a new tab.');
      } else {
        setLoginError('Failed to sign in. Please try again.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleOptimize = async () => {
    if (!prompt.trim()) return;
    setIsProcessing(true);
    try {
      const response = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (!response.ok) throw new Error('Optimization failed');
      const data: ScheduleResponse = await response.json();
      setSchedule(data);
      setPushedTasks(new Set());
      setPushSuccess(false);
    } catch (err) {
      console.error('Error optimizing schedule:', err);
      alert('Failed to optimize schedule. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePushToCalendar = async () => {
    if (!schedule || !token) return;
    setIsPushing(true);
    let successCount = 0;
    try {
      const newPushed = new Set(pushedTasks);
      for (let i = 0; i < schedule.tasks.length; i++) {
        if (!pushedTasks.has(i)) {
          await addToCalendar(schedule.tasks[i], token);
          newPushed.add(i);
          successCount++;
        }
      }
      setPushedTasks(newPushed);
      setPushSuccess(true);
      setTimeout(() => setPushSuccess(false), 3000);
    } catch (err) {
      console.error('Error pushing to calendar:', err);
      alert('Failed to add some events to calendar.');
    } finally {
      setIsPushing(false);
    }
  };

  const handleRemoveTask = (index: number) => {
    if (!schedule) return;
    const newTasks = [...schedule.tasks];
    newTasks.splice(index, 1);
    setSchedule({ ...schedule, tasks: newTasks });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'CRITICAL': return { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500', bar: 'bg-red-500', grad: 'from-red-500/10' };
      case 'STRATEGIC': return { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-white/10', bar: 'bg-amber-500', grad: 'from-white/5' };
      default: return { bg: 'bg-slate-500/20', text: 'text-slate-400', border: 'border-white/10', bar: 'bg-slate-500', grad: 'from-white/5' };
    }
  };

  const formatDisplayTime = (time24: string) => {
    try {
      const [h, m] = time24.split(':');
      const date = new Date();
      date.setHours(parseInt(h, 10), parseInt(m, 10));
      return format(date, 'hh:mm a');
    } catch (e) {
      return time24;
    }
  };

  const totalTasks = schedule?.tasks.length || 0;
  const unpushedCount = totalTasks - pushedTasks.size;

  if (needsAuth) {
    return (
      <div className="h-screen w-screen bg-[#050508] text-slate-200 font-sans flex items-center justify-center p-8 overflow-hidden relative">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-900/20 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-emerald-900/10 rounded-full blur-[150px]"></div>
        
        <div className="z-10 bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-10 flex flex-col items-center shadow-2xl max-w-md w-full">
          <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(99,102,241,0.4)] mb-6">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 mb-2">Life Saver <span className="text-sm font-mono text-indigo-400 opacity-80 uppercase tracking-widest ml-2 italic">v2.4 AI</span></h1>
          <p className="text-slate-400 text-center mb-8">Your intelligent productivity companion. Sign in to connect your calendar.</p>
          
          {loginError && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm text-center w-full">
              {loginError}
              <div className="mt-2 text-xs opacity-80">
                To open in a new tab, click the arrow icon in the top right of the preview panel.
              </div>
            </div>
          )}

          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button w-full flex items-center justify-center gap-3 px-6 py-3 bg-white hover:bg-gray-100 text-gray-800 rounded-xl transition-all font-medium shadow-lg"
          >
            {isLoggingIn ? 'Connecting...' : (
              <>
                <svg className="w-5 h-5" version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  <path fill="none" d="M0 0h48v48H0z"></path>
                </svg>
                Sign in with Google
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-[#050508] text-slate-200 font-sans relative overflow-hidden flex flex-col p-4 md:p-8">
      {/* Background Mesh Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-900/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-emerald-900/10 rounded-full blur-[150px] pointer-events-none"></div>
      
      {/* Header Navigation */}
      <header className="flex justify-between items-center mb-6 md:mb-8 relative z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.4)]">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
          </div>
          <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 hidden sm:block">
            LIFE SAVER <span className="text-xs font-mono text-indigo-400 opacity-80 uppercase tracking-widest ml-2 italic">v2.4 AI</span>
          </h1>
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-slate-500 uppercase tracking-widest">Sync Status</span>
            <span className="text-xs text-emerald-400 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> {user?.email} Connected
            </span>
          </div>
          <button onClick={logout} className="px-4 md:px-5 py-2 md:py-2.5 bg-white/5 border border-white/10 rounded-full text-xs font-semibold backdrop-blur-md hover:bg-white/10 transition-all text-slate-300">
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10 min-h-0">
        
        {/* Left Panel: Natural Language Input */}
        <section className="lg:col-span-5 flex flex-col gap-4 min-h-0">
          <div className="flex-1 bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-5 md:p-6 flex flex-col shadow-2xl min-h-[300px]">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-400">What's on your plate?</h2>
              <span className="text-[10px] px-2 py-1 bg-indigo-500/20 text-indigo-300 rounded border border-indigo-500/30 whitespace-nowrap">NATURAL LANGUAGE ENGINE</span>
            </div>
            <div className="flex-1 relative group flex flex-col">
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full flex-1 bg-transparent border-none focus:ring-0 focus:outline-none text-base md:text-lg leading-relaxed text-slate-100 placeholder-slate-600 resize-none pb-16" 
                placeholder="Describe your tasks and deadlines... e.g. 'I have a board meeting at 9am tomorrow, need to prep slides for 2 hours before that, and don't forget my 6pm pilates class today.'"
              ></textarea>
              <div className="absolute bottom-0 right-0 p-2 md:p-4">
                <button 
                  onClick={handleOptimize}
                  disabled={isProcessing || !prompt.trim()}
                  className="px-4 md:px-6 py-2.5 md:py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-2xl shadow-[0_0_30px_rgba(79,70,229,0.3)] disabled:shadow-none transition-all font-bold flex items-center gap-2 group-hover:scale-105"
                >
                  {isProcessing ? 'Optimizing...' : 'Optimize Schedule'}
                  {!isProcessing && (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                  )}
                </button>
              </div>
            </div>
          </div>
          
          <AnimatePresence>
            {schedule && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="h-auto md:h-32 bg-indigo-500/10 backdrop-blur-xl border border-indigo-500/20 rounded-3xl p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-indigo-300 uppercase font-bold tracking-tighter mb-1">AI insight</p>
                  <p className="text-sm text-slate-300 leading-snug">{schedule.insight}</p>
                  <p className="text-xs text-indigo-400 mt-2 italic">"{schedule.motivationalNudge}"</p>
                </div>
                <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-full border-4 border-indigo-500/30 border-t-indigo-400 flex items-center justify-center">
                  <span className="text-sm font-bold">{totalTasks}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Right Panel: AI Generated Schedule */}
        <section className="lg:col-span-7 flex flex-col gap-4 md:gap-6 min-h-0">
          <div className="flex justify-between items-end mb-1 px-2 shrink-0">
            <h2 className="text-xl md:text-2xl font-light text-white">AI <span className="font-bold">Suggested Flow</span></h2>
            <p className="text-xs text-slate-500 font-mono">PROPOSED: {format(new Date(), 'MMM dd, yyyy').toUpperCase()}</p>
          </div>
          
          <div className="flex-1 bg-white/[0.02] border border-white/5 rounded-[2rem] p-4 flex flex-col gap-3 overflow-hidden shadow-inner">
            <div className="flex-1 overflow-y-auto pr-2 flex flex-col gap-3 custom-scrollbar">
              {!schedule ? (
                <div className="h-full flex items-center justify-center text-slate-600 text-sm">
                  Waiting for input...
                </div>
              ) : (
                <AnimatePresence>
                  {schedule.tasks.map((task, idx) => {
                    const colors = getPriorityColor(task.priority);
                    const isPushed = pushedTasks.has(idx);
                    return (
                      <motion.div 
                        key={`${task.title}-${idx}`}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: isPushed ? 0.6 : 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ delay: idx * 0.1 }}
                        className={`group relative bg-gradient-to-r ${colors.grad} to-transparent border-l-4 ${colors.border} p-4 md:p-5 rounded-xl backdrop-blur-md shrink-0`}
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[10px] font-bold ${colors.bg} ${colors.text} px-2 py-0.5 rounded-sm uppercase tracking-tighter`}>
                                {task.priority}
                              </span>
                              <span className="text-xs font-mono text-slate-400">
                                {formatDisplayTime(task.startTime)} — {formatDisplayTime(task.endTime)}
                              </span>
                            </div>
                            <h3 className="text-base md:text-lg font-semibold text-white mb-1">{task.title}</h3>
                            <p className="text-sm text-slate-400">{task.description}</p>
                            {task.subtasks && task.subtasks.length > 0 && (
                              <ul className="mt-2 text-xs text-slate-500 list-disc list-inside">
                                {task.subtasks.map((st, i) => (
                                  <li key={i}>{st}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            {isPushed ? (
                              <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg" title="Pushed to Calendar">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                              </div>
                            ) : (
                              <button onClick={() => handleRemoveTask(idx)} className="p-2 hover:bg-white/10 rounded-lg text-slate-400 transition-colors">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                              </button>
                            )}
                            {task.priority === 'CRITICAL' && !isPushed && (
                              <div className="w-10 h-1 bg-red-500/40 rounded-full mt-2"></div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
            
            {/* Action Bar */}
            <div className="mt-auto flex items-center justify-between p-2 pt-4 border-t border-white/5 shrink-0">
              <p className="text-[10px] md:text-xs text-slate-500 italic hidden sm:block">AI has accounted for context limits.</p>
              <div className="flex gap-2 w-full sm:w-auto justify-end">
                <button 
                  onClick={() => setSchedule(null)}
                  disabled={!schedule || isPushing}
                  className="px-4 py-2 border border-white/10 rounded-xl text-xs font-medium hover:bg-white/5 disabled:opacity-50 transition-all text-slate-300"
                >
                  Clear Flow
                </button>
                <button 
                  onClick={handlePushToCalendar}
                  disabled={!schedule || isPushing || unpushedCount === 0}
                  className={`px-4 md:px-6 py-2 ${pushSuccess ? 'bg-emerald-500' : 'bg-emerald-600 hover:bg-emerald-500'} text-white rounded-xl text-xs font-bold shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50 disabled:shadow-none transition-all`}
                >
                  {isPushing ? 'Pushing...' : pushSuccess ? 'Success!' : `Push ${unpushedCount} Events to Calendar`}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
      
      {/* Sub-Footer Info */}
      <footer className="mt-4 md:mt-6 flex justify-between items-center text-[9px] md:text-[10px] uppercase tracking-widest text-slate-600 font-mono border-t border-white/5 pt-3 md:pt-4 shrink-0">
        <div>Neural Processor: <span className="text-slate-400">LIFESAVER-BETA-O1</span></div>
        <div className="hidden sm:flex gap-4 md:gap-6">
          <span>Privacy Mode Active</span>
          <span>Encrypted Workspace</span>
          <span className="text-indigo-400">System Stable</span>
        </div>
      </footer>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
    </div>
  );
}

