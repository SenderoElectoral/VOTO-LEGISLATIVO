import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, Law, Vote, LawType, LawStatus, UserRole, VoteOption } from './types';
import LawCard from './components/LawCard';
import { Users, Gavel, LogOut, Plus, Trash2, LayoutDashboard, Info, Database, Link as LinkIcon, AlertTriangle, Check, X } from 'lucide-react';
import { initFirebase, isFirebaseInitialized, subscribeToCollection, addData, deleteData, updateData } from './services/firebase';

// --- MOCK DATA FOR INITIALIZATION ---
const INITIAL_USERS: User[] = [
  { id: 'admin', name: 'Administrador Supremo', password: 'admin', role: UserRole.ADMIN, party: 'GM', seats: 0 },
  { id: 'u1', name: 'Lord Valerius', password: '123', role: UserRole.LEGISLATOR, party: 'Conservadores', seats: 10 },
  { id: 'u2', name: 'Lady Aelith', password: '123', role: UserRole.LEGISLATOR, party: 'Reformistas', seats: 8 },
  { id: 'u3', name: 'Baron Kael', password: '123', role: UserRole.LEGISLATOR, party: 'Independientes', seats: 5 },
];

const App: React.FC = () => {
  // --- STATE ---
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Data State
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [laws, setLaws] = useState<Law[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);

  // Connectivity State
  const [isOnline, setIsOnline] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [firebaseConfigStr, setFirebaseConfigStr] = useState('');
  const [configError, setConfigError] = useState('');
  const [shareUrl, setShareUrl] = useState('');

  // Login Form State
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Admin Forms State
  const [newUser, setNewUser] = useState<Partial<User>>({ role: UserRole.LEGISLATOR, name: '', password: '', party: '', seats: 1 });
  const [newLaw, setNewLaw] = useState<Partial<Law>>({ type: LawType.SECONDARY, title: '', description: '' });

  // --- INITIALIZATION & SYNC ---

  // Check for config in URL or LocalStorage
  useEffect(() => {
    const connectToDb = async (configData: any) => {
      const success = initFirebase(configData);
      if (success) {
        setIsOnline(true);
        setFirebaseConfigStr(JSON.stringify(configData, null, 2));
        localStorage.setItem('rpg_legislative_db_config', JSON.stringify(configData));
        
        // Setup Listeners
        subscribeToCollection('users', (data) => {
          if (data.length > 0) setUsers(data as User[]);
          else {
             // If DB is empty, seed it with current local Initial Users so Admin can log in
             INITIAL_USERS.forEach(u => addData('users', u));
          }
        });
        subscribeToCollection('laws', (data) => setLaws(data as Law[]));
        subscribeToCollection('votes', (data) => setVotes(data as Vote[]));
      }
    };

    // 1. Check URL Hash for shared config
    const hash = window.location.hash;
    if (hash.startsWith('#config=')) {
      try {
        const configBase64 = hash.replace('#config=', '');
        const configStr = atob(configBase64);
        const config = JSON.parse(configStr);
        connectToDb(config);
        // Clean URL
        window.history.replaceState(null, '', window.location.pathname);
        return; 
      } catch (e) {
        console.error("Error parsing config from URL", e);
      }
    }

    // 2. Check LocalStorage
    const savedConfig = localStorage.getItem('rpg_legislative_db_config');
    if (savedConfig) {
      try {
        connectToDb(JSON.parse(savedConfig));
      } catch (e) {
        console.error("Invalid saved config");
      }
    }
  }, []);

  const handleConnectDb = () => {
    try {
      const config = JSON.parse(firebaseConfigStr);
      const success = initFirebase(config);
      if (success) {
        setIsOnline(true);
        localStorage.setItem('rpg_legislative_db_config', JSON.stringify(config));
        setConfigError('');
        setShowConfig(false);
        
        // Setup Listeners immediately
        subscribeToCollection('users', (data) => {
             if (data.length > 0) setUsers(data as User[]);
             else INITIAL_USERS.forEach(u => addData('users', u));
        });
        subscribeToCollection('laws', (data) => setLaws(data as Law[]));
        subscribeToCollection('votes', (data) => setVotes(data as Vote[]));
      } else {
        setConfigError('No se pudo conectar. Verifica la configuración.');
      }
    } catch (e) {
      setConfigError('JSON inválido. Asegúrate de copiar todo el objeto.');
    }
  };

  const handleDisconnect = () => {
      localStorage.removeItem('rpg_legislative_db_config');
      window.location.reload();
  }

  const generateShareLink = () => {
      if (!firebaseConfigStr) return;
      const base64Config = btoa(firebaseConfigStr);
      const url = `${window.location.origin}${window.location.pathname}#config=${base64Config}`;
      setShareUrl(url);
  };

  // --- LOGIC ---

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = users.find(u => u.name === loginUsername && u.password === loginPassword);
    if (user) {
      setCurrentUser(user);
      setLoginError('');
      setLoginUsername('');
      setLoginPassword('');
    } else {
      setLoginError('Credenciales inválidas.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const calculateLawStatus = useCallback((law: Law, currentVotes: Vote[]): LawStatus => {
    if (law.status !== LawStatus.ACTIVE) return law.status;

    let votesFor = 0;
    
    currentVotes.forEach(v => {
      const u = users.find(user => user.id === v.userId);
      if (u) {
        if (v.option === VoteOption.FOR) votesFor += u.seats;
      }
    });

    const requiredFor = law.type === LawType.CONSTITUTIONAL 
      ? Math.ceil(law.totalChamberSeats * 0.75) 
      : Math.floor(law.totalChamberSeats * 0.5) + 1;

    if (votesFor >= requiredFor) return LawStatus.APPROVED;

    const votedSeats = currentVotes.reduce((acc, v) => {
        const u = users.find(user => user.id === v.userId);
        return acc + (u ? u.seats : 0);
    }, 0);

    const remainingSeats = law.totalChamberSeats - votedSeats;
    const maxPossibleFor = votesFor + remainingSeats;

    if (maxPossibleFor < requiredFor) return LawStatus.REJECTED;

    return LawStatus.ACTIVE;
  }, [users]);

  // Effect to update statuses automatically
  useEffect(() => {
    // Only Admin or System should really update status to avoid write conflicts, 
    // but in this serverless mesh, anyone can trigger the update check locally.
    // We only write to DB if it changes.
    if (!currentUser) return; // Prevent loop if no user

    laws.forEach(law => {
        if (law.status !== LawStatus.ACTIVE) return;
        const lawVotes = votes.filter(v => v.lawId === law.id);
        const newStatus = calculateLawStatus(law, lawVotes);
        
        if (newStatus !== law.status) {
            if (isOnline) {
                updateData('laws', law.id, { status: newStatus });
            } else {
                setLaws(prev => prev.map(l => l.id === law.id ? { ...l, status: newStatus } : l));
            }
        }
    });
  }, [votes, calculateLawStatus, isOnline, laws, currentUser]);

  // --- CRUD HANDLERS ---

  const handleCreateUser = () => {
    if (!newUser.name || !newUser.password || (newUser.role === UserRole.LEGISLATOR && !newUser.party)) return;
    
    const userToCreate = {
      // Don't manually set ID for Firestore auto-id unless specific, but for users useful to have consistent ID? 
      // Let's use timestamp for local, firestore auto for cloud, OR just timestamp for both.
      id: Date.now().toString(),
      name: newUser.name,
      password: newUser.password,
      role: newUser.role as UserRole,
      party: newUser.party || 'ADMIN',
      seats: newUser.seats || 0
    };

    if (isOnline) {
        addData('users', userToCreate);
    } else {
        setUsers([...users, userToCreate]);
    }
    setNewUser({ role: UserRole.LEGISLATOR, name: '', password: '', party: '', seats: 1 });
  };

  const handleDeleteUser = (id: string) => {
    if (isOnline) {
        deleteData('users', id);
    } else {
        setUsers(users.filter(u => u.id !== id));
    }
  };

  const handleCreateLaw = () => {
    if (!newLaw.title || !newLaw.description) return;
    const totalChamberSeats = users.reduce((acc, u) => u.role === UserRole.LEGISLATOR ? acc + u.seats : acc, 0);

    const law: Law = {
      id: Date.now().toString(),
      title: newLaw.title,
      description: newLaw.description,
      type: newLaw.type as LawType,
      status: LawStatus.ACTIVE,
      createdAt: Date.now(),
      totalChamberSeats: totalChamberSeats
    };

    if (isOnline) {
        addData('laws', law);
    } else {
        setLaws([law, ...laws]);
    }
    setNewLaw({ type: LawType.SECONDARY, title: '', description: '' });
  };

  const handleVote = (lawId: string, option: VoteOption) => {
    if (!currentUser) return;
    
    // Check if vote exists
    const existingVote = votes.find(v => v.lawId === lawId && v.userId === currentUser.id);

    const newVoteData = {
      lawId,
      userId: currentUser.id,
      option,
      timestamp: Date.now(),
      createdAt: Date.now()
    };

    if (isOnline) {
        if (existingVote) {
            // Update logic is tricky without ID reference in state, finding doc ID is needed.
            // Since we sync data with IDs, `existingVote` should have `id` property injected by listener
            if ((existingVote as any).id) {
                updateData('votes', (existingVote as any).id, { option, timestamp: Date.now() });
            }
        } else {
            addData('votes', newVoteData);
        }
    } else {
        const otherVotes = votes.filter(v => !(v.lawId === lawId && v.userId === currentUser.id));
        setVotes([...otherVotes, newVoteData]);
    }
  };

  // --- RENDER CONFIG MODAL ---
  if (showConfig) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
            <div className="bg-slate-900 w-full max-w-2xl rounded-xl border border-slate-700 p-6 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold flex items-center gap-2 text-white">
                        <Database className="text-blue-500" /> Configuración de Base de Datos
                    </h2>
                    <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-white"><X /></button>
                </div>

                <div className="space-y-6">
                    <div className="bg-slate-800 p-4 rounded text-sm text-slate-300 leading-relaxed border border-slate-700">
                        <p className="mb-2"><strong className="text-white">Para activar el modo multijugador:</strong></p>
                        <ol className="list-decimal pl-5 space-y-1">
                            <li>Ve a <a href="https://console.firebase.google.com/" target="_blank" className="text-blue-400 hover:underline">Firebase Console</a> y crea un proyecto gratuito.</li>
                            <li>En "Project Settings" (Configuración), busca "Your apps" y selecciona web (<code>&lt;/&gt;</code>).</li>
                            <li>Copia el objeto <code>firebaseConfig</code> que aparece.</li>
                            <li>Crea una base de datos en <strong>Cloud Firestore</strong> (modo test para empezar).</li>
                            <li>Pega la configuración abajo.</li>
                        </ol>
                    </div>

                    <textarea 
                        className="w-full h-40 bg-slate-950 border border-slate-700 rounded p-4 font-mono text-xs text-green-400 focus:outline-none focus:border-blue-500"
                        placeholder='{ "apiKey": "...", "authDomain": "...", "projectId": "...", ... }'
                        value={firebaseConfigStr}
                        onChange={(e) => setFirebaseConfigStr(e.target.value)}
                    ></textarea>

                    {configError && <p className="text-red-400 text-sm font-bold flex items-center gap-2"><AlertTriangle size={16}/> {configError}</p>}

                    <div className="flex gap-4">
                        <button onClick={handleConnectDb} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded transition-all">
                            Conectar y Guardar
                        </button>
                        {isOnline && (
                             <button onClick={handleDisconnect} className="px-4 py-3 bg-red-900/50 text-red-400 border border-red-900 hover:bg-red-900/80 rounded font-bold transition-all">
                                Desconectar
                            </button>
                        )}
                    </div>
                    
                    {isOnline && (
                        <div className="mt-6 pt-6 border-t border-slate-800">
                             <h3 className="font-bold text-white mb-2 flex items-center gap-2">
                                <LinkIcon size={18} /> Invitar Legisladores
                             </h3>
                             <p className="text-xs text-slate-400 mb-3">
                                Comparte este enlace para que otros entren directamente a tu base de datos sin configurar nada.
                             </p>
                             <div className="flex gap-2">
                                 <input readOnly type="text" value={shareUrl || "Genera el enlace primero..."} className="flex-1 bg-slate-950 border border-slate-800 rounded px-3 text-xs text-slate-500" />
                                 <button onClick={generateShareLink} className="bg-slate-700 hover:bg-slate-600 text-white text-xs px-3 py-2 rounded font-bold">
                                    Generar Link
                                 </button>
                             </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
      )
  }

  // --- RENDER LOGIN ---
  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[url('https://images.unsplash.com/photo-1541872703-74c5963631df?q=80&w=2670&auto=format&fit=crop')] bg-cover bg-center">
        <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm"></div>
        <div className="relative w-full max-w-md p-8 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-10">
          
          <button 
            onClick={() => setShowConfig(true)}
            className={`absolute top-4 right-4 p-2 rounded-full transition-colors ${isOnline ? 'bg-green-900/30 text-green-400 border border-green-800' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'}`}
            title={isOnline ? "Conectado a la Nube" : "Modo Local (Click para conectar)"}
          >
            <Database size={18} />
          </button>

          <div className="flex justify-center mb-6">
             <div className="p-3 bg-blue-600 rounded-full shadow-lg shadow-blue-500/20">
               <Gavel size={32} className="text-white" />
             </div>
          </div>
          <h1 className="text-3xl font-bold text-center text-white mb-2">Poder Legislativo</h1>
          <p className="text-center text-slate-400 mb-8">
            {isOnline ? <span className="text-green-400 font-bold flex justify-center items-center gap-1"><Check size={14}/> Sistema Online</span> : "Sistema Local (Sin conexión)"}
          </p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Nombre</label>
              <input 
                type="text" 
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nombre del legislador"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Contraseña</label>
              <input 
                type="password" 
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="••••••"
              />
            </div>
            {loginError && <p className="text-red-400 text-sm text-center">{loginError}</p>}
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded transition-all shadow-lg shadow-blue-900/20">
              Iniciar Sesión
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- RENDER APP ---
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Gavel className="text-blue-500" size={24} />
              <span className="text-xl font-bold text-white tracking-tight">Cámara Legislativa</span>
            </div>
            <div className="flex items-center gap-4 sm:gap-6">
               {/* Online Indicator */}
               <div 
                 onClick={() => setShowConfig(true)}
                 className={`cursor-pointer px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-2 ${isOnline ? 'bg-green-900/20 text-green-400 border-green-900' : 'bg-slate-800 text-slate-500 border-slate-700'}`}
               >
                 <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-slate-500'}`}></div>
                 {isOnline ? 'ONLINE' : 'LOCAL'}
               </div>

              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-white">{currentUser.name}</p>
                <p className="text-xs text-slate-400">
                  {currentUser.role === UserRole.ADMIN ? 'Administrador' : `${currentUser.seats} Escaños | ${currentUser.party}`}
                </p>
              </div>
              <button onClick={handleLogout} className="text-slate-400 hover:text-white transition-colors">
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow p-4 sm:p-8 max-w-7xl mx-auto w-full">
        
        {/* ADMIN DASHBOARD */}
        {currentUser.role === UserRole.ADMIN && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* User Management */}
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold flex items-center gap-2"><Users size={20}/> Gestión de Usuarios</h2>
                </div>
                <div className="space-y-4 mb-6 p-4 bg-slate-800/50 rounded-lg">
                  <h3 className="text-sm font-semibold text-slate-300 mb-2">Crear Nuevo Legislador</h3>
                  <input 
                    type="text" 
                    placeholder="Nombre (Usuario para Login)" 
                    className="w-full p-2 rounded bg-slate-900 border border-slate-700 text-sm focus:border-blue-500 focus:outline-none" 
                    value={newUser.name || ''} 
                    onChange={e => setNewUser({...newUser, name: e.target.value})} 
                  />
                  <input 
                    type="password" 
                    placeholder="Contraseña de Acceso" 
                    className="w-full p-2 rounded bg-slate-900 border border-slate-700 text-sm focus:border-blue-500 focus:outline-none" 
                    value={newUser.password || ''} 
                    onChange={e => setNewUser({...newUser, password: e.target.value})} 
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="text" 
                      placeholder="Organización Política" 
                      className="w-full p-2 rounded bg-slate-900 border border-slate-700 text-sm focus:border-blue-500 focus:outline-none" 
                      value={newUser.party || ''} 
                      onChange={e => setNewUser({...newUser, party: e.target.value})} 
                    />
                    <input 
                      type="number" 
                      placeholder="Nº Escaños" 
                      className="w-full p-2 rounded bg-slate-900 border border-slate-700 text-sm focus:border-blue-500 focus:outline-none" 
                      value={newUser.seats || ''} 
                      onChange={e => setNewUser({...newUser, seats: parseInt(e.target.value) || 0})} 
                    />
                  </div>
                  <button onClick={handleCreateUser} className="w-full bg-indigo-600 hover:bg-indigo-500 py-2 rounded text-sm font-bold flex items-center justify-center gap-2 transition-colors">
                    <Plus size={16}/> Crear Acceso
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Usuarios Activos</h3>
                  {users.map(u => (
                    <div key={u.id} className="flex justify-between items-center p-3 bg-slate-800 rounded border border-slate-700 text-sm">
                      <div>
                        <span className="font-bold block text-white">{u.name}</span>
                        <span className="text-slate-400 text-xs">
                          {u.role === UserRole.ADMIN 
                            ? 'ADMINISTRADOR' 
                            : `Clave: ${u.password} | ${u.seats} escaños | ${u.party}`}
                        </span>
                      </div>
                      {u.id !== 'admin' && (
                        <button onClick={() => handleDeleteUser(u.id)} className="text-red-400 hover:text-red-300 p-1 hover:bg-red-900/30 rounded transition-colors"><Trash2 size={16}/></button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Law Management */}
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                 <h2 className="text-xl font-bold flex items-center gap-2 mb-4"><LayoutDashboard size={20}/> Convocar Votación</h2>
                 <div className="space-y-4">
                    <input type="text" placeholder="Nombre de la Ley" className="w-full p-2 rounded bg-slate-800 border border-slate-700 focus:border-blue-500 focus:outline-none" value={newLaw.title} onChange={e => setNewLaw({...newLaw, title: e.target.value})} />
                    <select className="w-full p-2 rounded bg-slate-800 border border-slate-700 text-slate-300 focus:border-blue-500 focus:outline-none" value={newLaw.type} onChange={e => setNewLaw({...newLaw, type: e.target.value as LawType})}>
                      <option value={LawType.SECONDARY}>Ley Secundaria (50% + 1)</option>
                      <option value={LawType.CONSTITUTIONAL}>Ley Constitucional (75%)</option>
                    </select>
                    <textarea rows={4} placeholder="Descripción de la ley..." className="w-full p-2 rounded bg-slate-800 border border-slate-700 focus:border-blue-500 focus:outline-none" value={newLaw.description} onChange={e => setNewLaw({...newLaw, description: e.target.value})}></textarea>
                    <button onClick={handleCreateLaw} className="w-full bg-blue-600 hover:bg-blue-500 py-3 rounded font-bold flex items-center justify-center gap-2 transition-colors">
                      <Gavel size={18}/> Iniciar Votación
                    </button>
                 </div>
              </div>
            </div>
            <div className="border-t border-slate-800 my-8"></div>
          </div>
        )}

        {/* ACTIVE & HISTORY LIST */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-slate-200">Sesión Legislativa</h2>
          {laws.length === 0 ? (
            <div className="text-center py-20 bg-slate-900/50 rounded-xl border-2 border-dashed border-slate-800">
              <p className="text-slate-500">No hay votaciones activas ni históricas.</p>
            </div>
          ) : (
            laws.map(law => (
              <LawCard 
                key={law.id} 
                law={law} 
                currentUser={currentUser}
                allUsers={users}
                votes={votes.filter(v => v.lawId === law.id)}
                onVote={handleVote}
              />
            ))
          )}
        </div>
      </main>
    </div>
  );
};

export default App;