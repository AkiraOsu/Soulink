'use client';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CloudOff,
  Footprints,
  House,
  Info,
  Layers3,
  Leaf,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  initialProfiles,
  examples,
  adaptation,
  type Profile,
  type Activity,
  type ActivityExercise,
  type RecordEntry,
} from '@/lib/soulink';
import { setupOffline } from '@/lib/offline';
import { createId } from '@/lib/id';
const nav = [
  { name: 'Mi espacio', label: 'Inicio', icon: House },
  { name: 'Actividades', label: 'Actividades', icon: BookOpen },
  { name: 'Soulink Cards', label: 'Adaptar', icon: Layers3 },
  { name: 'Perfiles', label: 'Perfiles', icon: Users },
  { name: 'Progreso', label: 'Progreso', icon: TrendingUp },
];
const stepOptions = [2, 3, 4, 5, 6];
function cover(a: Activity) {
  const text = (a.id + ' ' + a.title + ' ' + a.category).toLowerCase();
  return /rutina|routine|manos|cotidiana/.test(text)
    ? '/media/routine.webp'
    : /space|conteo|contar|númer|estrella|lógico/.test(text)
      ? '/media/counting.webp'
      : '/media/emotions.webp';
}
function ActivityRow({
  activity: a,
  onOpen,
}: {
  activity: Activity;
  onOpen: () => void;
}) {
  return (
    <button className="activity-row" onClick={onOpen}>
      <img src={cover(a)} alt="" width={96} height={96} loading="lazy" />
      <span className="row-copy">
        <small>{a.category}</small>
        <b>{a.title}</b>
        <span>
          {a.minutes} min <span aria-hidden="true">·</span> {a.steps.length}{' '}
          pasos
        </span>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
export default function Home() {
  const [page, setPage] = useState('Mi espacio'),
    [role, setRole] = useState('Docente'),
    [profiles, setProfiles] = useState<Profile[]>(initialProfiles),
    [selected, setSelected] = useState('leo'),
    [activities, setActivities] = useState<Activity[]>(examples),
    [records, setRecords] = useState<RecordEntry[]>([]),
    [ready, setReady] = useState(false),
    [online, setOnline] = useState(true),
    [storageError, setStorageError] = useState(''),
    [toast, setToast] = useState(''),
    [modal, setModal] = useState(''),
    [active, setActive] = useState<Activity | null>(null),
    [step, setStep] = useState(-1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [aiReady, setAiReady] = useState(false),
    [aiStatus, setAiStatus] = useState('Comprobando Ollama…'),
    [goal, setGoal] = useState('Reconocer emociones'),
    [kind, setKind] = useState('Actividad educativa'),
    [source, setSource] = useState(''),
    [stepCount, setStepCount] = useState<number | null>(null),
    [selectedAnswer, setSelectedAnswer] = useState(''),
    [answerFeedback, setAnswerFeedback] = useState(''),
    [draft, setDraft] = useState<Profile>(initialProfiles[0]);
  const p = profiles.find((v) => v.id === selected) || profiles[0],
    history = records.filter((r) => r.profileId === p.id),
    plan = adaptation(history),
    selectedStepCount = stepCount ?? plan.steps,
    saved = activities.filter((a) => !a.profileId || a.profileId === p.id),
    currentExercise = active?.activities?.[step];
  useEffect(() => {
    try {
      const stored = localStorage.getItem('soulink-v1');
      if (stored) {
        const d = JSON.parse(stored);
        if (d.version === 1 && Array.isArray(d.profiles) && d.profiles.length) {
          setProfiles(d.profiles);
          setActivities(
            (d.activities || examples).map((a: Activity) =>
              a.origin === 'Ejemplo'
                ? examples.find((e) => e.id === a.id) || a
                : a,
            ),
          );
          setRecords(d.records || []);
          setSelected(
            d.profiles.some((p: Profile) => p.id === d.selected)
              ? d.selected
              : d.profiles[0].id,
          );
        }
      }
    } catch {
      setStorageError(
        'No pudimos leer los datos locales. Puedes continuar con los ejemplos.',
      );
    }
    setReady(true);
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    fetch('/api/ai')
      .then(async (response) => {
        if (!response.ok) throw Error('No pudimos consultar Ollama.');
        return (await response.json()) as {
          configured: boolean;
          available: boolean;
          modelAvailable: boolean;
          message: string;
        };
      })
      .then((data) => {
        setAiReady(data.configured && data.available && data.modelAvailable);
        setAiStatus(data.message);
      })
      .catch(() => {
        setAiReady(false);
        setAiStatus(
          'No se pudo consultar Ollama. Comprueba que SOULINK y Ollama estén abiertos en esta computadora.',
        );
      });
    void setupOffline().catch(() => {});
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(
          'soulink-v1',
          JSON.stringify({
            version: 1,
            profiles,
            activities,
            records,
            selected,
          }),
        );
      } catch {
        setStorageError(
          'El almacenamiento está lleno o bloqueado. Los cambios no se conservarán.',
        );
      }
  }, [ready, profiles, activities, records, selected]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const context = (
      document as Document & {
        modelContext?: {
          registerTool: (t: unknown, o: unknown) => Promise<void>;
        };
      }
    ).modelContext;
    if (!context) return;
    const c = new AbortController();
    Promise.resolve(
      context.registerTool(
        {
          name: 'soulink_open_activity_creator',
          description:
            'Abre el formulario de actividad; no genera ni guarda contenido.',
          inputSchema: {
            type: 'object',
            properties: {},
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false },
          execute(input: unknown) {
            if (
              !input ||
              typeof input !== 'object' ||
              Object.keys(input).length
            )
              throw Error('No se aceptan parámetros');
            setModal('create');
            return { opened: true };
          },
        },
        { signal: c.signal },
      ),
    ).catch(() => {});
    return () => c.abort();
  }, []);
  useEffect(() => {
    const bridge = (
      window as Window & {
        ReactNativeWebView?: { postMessage: (message: string) => void };
      }
    ).ReactNativeWebView;
    if (!bridge) return;
    bridge.postMessage(
      JSON.stringify({
        type: 'soulink-navigation',
        canGoBack: modal !== '' || page !== 'Mi espacio',
      }),
    );
    const goBack = () => {
      if (modal) {
        if (!busy) setModal('');
      } else if (page !== 'Mi espacio') {
        setPage('Mi espacio');
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    window.addEventListener('soulink-native-back', goBack);
    return () => window.removeEventListener('soulink-native-back', goBack);
  }, [modal, page, busy]);
  function openActivity(a: Activity) {
    setActive(a);
    setStep(-1);
    setSelectedAnswer('');
    setAnswerFeedback('');
    setError('');
    setModal('activity');
  }
  function create() {
    setGoal(p.goal);
    setSource('');
    setStepCount(null);
    setError('');
    setModal('create');
  }
  
  async function generate() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            age: p.age,
            goal: p.goal,
            interests: p.interests,
            support: p.support,
            preferences: p.preferences,
            skills: p.skills,
          },
          adultGoal: goal,
          kind,
          source,
          steps: selectedStepCount,
          history: history.slice(-8).map(({ outcome }) => ({ outcome })),
        }),
      });
      const data = (await res.json()) as { error?: string; activity: Activity };
      if (!res.ok)
        throw Error(data.error || 'No se pudo generar la actividad.');
      const a = {
        ...data.activity,
        id: createId(),
        profileId: p.id,
        origin: 'IA',
        category: kind,
      };
      setActivities((prev) => [a, ...prev]);
      openActivity(a);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'No se pudo conectar. Intenta de nuevo.',
      );
    } finally {
      setBusy(false);
    }
  }
  function answerExercise(exercise: ActivityExercise, answer: string) {
    setSelectedAnswer(answer);
    const choiceIndex = exercise.options.indexOf(answer);
    const feedback =
      exercise.choiceFeedback?.[choiceIndex] ||
      (answer === exercise.answer
        ? exercise.feedback
        : 'Puedes revisar la situación y probar otra opción.');
    setAnswerFeedback(
      exercise.answer !== null && answer !== exercise.answer
        ? `Aún no. ${feedback}`
        : feedback,
    );
  }
  const requiresCorrectAnswer = Boolean(
    currentExercise &&
      currentExercise.answer !== null &&
      currentExercise.options.length > 0,
  );
  const canAdvance =
    !requiresCorrectAnswer || selectedAnswer === currentExercise?.answer;
  function changeStep(next: number) {
    setSelectedAnswer('');
    setAnswerFeedback('');
    setStep(next);
  }
  function feedback(outcome: string) {
    if (!active) return;
    setRecords((prev) => [
      ...prev,
      {
        id: createId(),
        profileId: p.id,
        activityId: active.id,
        title: active.title,
        outcome,
        date: new Date().toISOString(),
        role,
      },
    ]);
    setModal('');
    setToast(
      'Registro guardado. Soulink Adapt actualizó la siguiente propuesta.',
    );
  }
  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return;
    setProfiles((prev) =>
      prev.some((v) => v.id === draft.id)
        ? prev.map((v) => (v.id === draft.id ? draft : v))
        : [...prev, draft],
    );
    setSelected(draft.id);
    setModal('');
    setToast('Perfil guardado en este dispositivo.');
  }
  const [search, setSearch] = useState('');
  const visible = saved.filter((a) =>
    (a.title + ' ' + a.category)
      .toLocaleLowerCase('es')
      .includes(search.toLocaleLowerCase('es')),
  );
  const featured = saved.find((a) => a.id === 'emotions') || saved[0];
  const titles: Record<string, string> = {
    'Mi espacio': 'Un ratito para aprender.',
    Actividades: 'Actividades',
    Perfiles: 'Sus propios caminos.',
    'Soulink Cards': 'Dale otra forma.',
    Progreso: 'Cada paso cuenta.',
    Configuración: 'Tu espacio.',
  };
  function navigate(next: string) {
    if (next === 'Soulink Cards') setStepCount(null);
    setPage(next);
    setSearch('');
    setError('');
    setToast('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function newProfile() {
    setDraft({
      ...initialProfiles[0],
      id: createId(),
      name: '',
      interests: '',
      skills: '',
    });
    setModal('profile');
  }
  function editProfile(value: Profile) {
    setDraft(value);
    setModal('profile');
  }
  return (
    <div className="soulink-app">
      <aside className="desktop-rail">
        <button
          className="wordmark"
          onClick={() => navigate('Mi espacio')}
          aria-label="Soulink, inicio"
        >
          <span className="brand-symbol">
            <Leaf size={22} />
          </span>
          soulink
        </button>
        <nav aria-label="Navegación principal">
          {nav.map((n) => (
            <button
              key={n.name}
              className={page === n.name ? 'rail-link active' : 'rail-link'}
              aria-current={page === n.name ? 'page' : undefined}
              onClick={() => navigate(n.name)}
            >
              <n.icon size={21} />
              {n.label}
            </button>
          ))}
        </nav>
        <div className="rail-bottom">
          <p>
            A su ritmo.
            <br />A su manera.
          </p>
          <button
            className="rail-link"
            onClick={() => navigate('Configuración')}
          >
            <Settings2 size={20} />
            Ajustes
          </button>
          <span className="local-note">
            <span />
            Guardado en este dispositivo
          </span>
        </div>
      </aside>
      <div className="app-shell">
        <header className="app-header">
          <button
            className="wordmark mobile-brand"
            onClick={() => navigate('Mi espacio')}
            aria-label="Soulink, inicio"
          >
            soulink
          </button>
          <span className="desktop-date">Un espacio para aprender juntos</span>
          <div className="header-actions">
            {!online && (
              <span className="offline-label">
                <CloudOff size={16} />
                Sin conexión
              </span>
            )}
            <button
              className="icon-button settings-button"
              aria-label="Abrir ajustes"
              onClick={() => navigate('Configuración')}
            >
              <Settings2 size={21} />
            </button>
            <button
              className={'profile-dot ' + p.color}
              aria-label={'Editar perfil de ' + p.name}
              onClick={() => editProfile(p)}
            >
              {p.name[0]}
            </button>
          </div>
        </header>
        <main id="main-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {page === 'Mi espacio'
                  ? 'HOY, A SU RITMO'
                  : page === 'Soulink Cards'
                    ? 'ADAPTAR UNA ACTIVIDAD'
                    : page === 'Configuración'
                      ? 'AJUSTES'
                      : page === 'Progreso'
                        ? 'LO QUE VAMOS APRENDIENDO'
                        : 'SOULINK'}
              </p>
              <h1>{titles[page]}</h1>
              <p className="page-subtitle">
                {page === 'Mi espacio'
                  ? 'Pequeñas experiencias para compartir con ' + p.name + '.'
                  : page === 'Actividades'
                    ? 'Elige una idea y háganla suya.'
                    : page === 'Perfiles'
                      ? 'Lo que le gusta. Lo que le ayuda.'
                      : page === 'Soulink Cards'
                        ? 'Parte de algo que ya tienes.'
                        : page === 'Progreso'
                          ? 'Observa, acompaña y vuelve a intentar.'
                          : 'Todo lo esencial, en un solo lugar.'}
              </p>
            </div>
            {['Mi espacio', 'Actividades', 'Perfiles'].includes(page) && (
              <button
                className="add-button"
                onClick={page === 'Perfiles' ? newProfile : create}
                aria-label={
                  page === 'Perfiles' ? 'Nuevo perfil' : 'Crear actividad'
                }
              >
                <Plus size={23} />
                <span>
                  {page === 'Perfiles' ? 'Nuevo perfil' : 'Crear actividad'}
                </span>
              </button>
            )}
          </div>
          {storageError && (
            <p className="error" role="alert">
              {storageError}
            </p>
          )}
          {!['Perfiles', 'Configuración'].includes(page) && (
            <div className="profile-switch">
              <span className="switch-label">Para</span>
              <button
                className="profile-switch-button"
                aria-label={'Cambiar perfil, actual: ' + p.name}
                aria-haspopup="dialog"
                aria-expanded={modal === 'choose-profile'}
                onClick={() => setModal('choose-profile')}
              >
                <span
                  className={'profile-dot switch-avatar ' + p.color}
                  aria-hidden="true"
                >
                  {p.name[0]}
                </span>
                <span className="switch-name">
                  {p.name}
                  <span> · {p.age} años</span>
                </span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <span className="profile-context">{p.preferences}</span>
            </div>
          )}
          {page === 'Mi espacio' && (
            <div className="home-grid">
              <section className="home-feature" aria-labelledby="today-label">
                <div className="section-heading">
                  <h2 id="today-label">Un buen comienzo</h2>
                  <span className="section-note">PARA HOY</span>
                </div>
                {featured && (
                  <article className="feature-card">
                    <button
                      className="feature-picture"
                      onClick={() => openActivity(featured)}
                      aria-label={'Abrir ' + featured.title}
                    >
                      <img
                        src={cover(featured)}
                        alt="Tarjetas ilustradas para explorar emociones"
                        width={960}
                        height={960}
                        fetchPriority="high"
                      />
                      <span className="photo-badge">
                        <Clock3 size={14} />
                        {featured.minutes} minutos juntos
                      </span>
                    </button>
                    <div className="feature-content">
                      <span className="category-label">
                        {featured.category}
                      </span>
                      <h3>{featured.title}</h3>
                      <p>{featured.description}</p>
                      <button
                        className="btn primary"
                        onClick={() => openActivity(featured)}
                      >
                        Vamos a empezar
                        <ArrowRight size={18} />
                      </button>
                    </div>
                  </article>
                )}
              </section>
              <section className="home-library" aria-labelledby="ideas-label">
                <div className="section-heading">
                  <h2 id="ideas-label">Para explorar</h2>
                  <button
                    className="text-button"
                    onClick={() => navigate('Actividades')}
                  >
                    Ver todas
                    <ChevronRight size={15} />
                  </button>
                </div>
                <div className="activity-list">
                  {saved.slice(0, 3).map((a) => (
                    <ActivityRow
                      key={a.id}
                      activity={a}
                      onOpen={() => openActivity(a)}
                    />
                  ))}
                </div>
                <button
                  className="adapt-shortcut"
                  onClick={() => navigate('Soulink Cards')}
                >
                  <span className="soft-icon">
                    <Layers3 size={24} />
                  </span>
                  <span>
                    <b>¿Ya tienes una actividad?</b>
                    <small>Adapta sus pasos a {p.name}.</small>
                  </span>
                  <ArrowUpRight size={21} />
                </button>
                <div className="rhythm-card">
                  <span className="rhythm-line" />
                  <span className="category-label">A SU RITMO</span>
                  <h3>{plan.label}</h3>
                  <p>{plan.description}</p>
                  <button
                    className="text-button"
                    onClick={() => navigate('Progreso')}
                  >
                    Ver su recorrido
                    <ArrowRight size={15} />
                  </button>
                </div>
              </section>
            </div>
          )}
          {page === 'Actividades' && (
            <>
              <label className="search-field">
                <Search size={20} />
                <input
                  type="search"
                  aria-label="Buscar actividades"
                  placeholder="Buscar una actividad"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="library-heading">
                <span>
                  {visible.length}{' '}
                  {visible.length === 1 ? 'actividad' : 'actividades'}
                </span>
                <span>Listas para compartir</span>
              </div>
              <div className="library-grid">
                {visible.map((a) => (
                  <button
                    className="library-card"
                    key={a.id}
                    onClick={() => openActivity(a)}
                  >
                    <div className="library-photo">
                      <img
                        src={cover(a)}
                        alt=""
                        width={960}
                        height={960}
                        loading="lazy"
                      />
                      <span className="photo-badge">{a.minutes} min</span>
                    </div>
                    <div className="library-copy">
                      <span className="category-label">{a.category}</span>
                      <h2>{a.title}</h2>
                      <p>{a.description}</p>
                      <span className="card-detail">
                        {a.steps.length} pasos
                        <ArrowUpRight size={18} />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
              {!visible.length && (
                <div className="empty-state">
                  <Search size={30} />
                  <h2>No encontramos esa actividad.</h2>
                  <p>Prueba otra palabra o prepara una nueva.</p>
                  <button className="btn primary" onClick={create}>
                    Crear actividad
                    <Plus size={17} />
                  </button>
                </div>
              )}
            </>
          )}
          {page === 'Perfiles' && (
            <>
              <p className="section-note profile-example-note">
                Los perfiles iniciales son ejemplos. Puedes editarlos o crear el
                tuyo.
              </p>
              <div className="profiles-grid">
                {profiles.map((v) => (
                  <article className="profile-card" key={v.id}>
                    <div className="profile-card-head">
                      <span className={'profile-dot large ' + v.color}>
                        {v.name[0]}
                      </span>
                      <button
                        className="icon-button"
                        aria-label={'Editar perfil de ' + v.name}
                        onClick={() => editProfile(v)}
                      >
                        <Pencil size={18} />
                      </button>
                    </div>
                    <h2>
                      {v.name}
                      <span>{v.age} años</span>
                    </h2>
                    <p>{v.goal}</p>
                    <dl>
                      <dt>Le gusta</dt>
                      <dd>{v.interests || 'Añade sus intereses'}</dd>
                      <dt>Le ayuda</dt>
                      <dd>{v.preferences}</dd>
                    </dl>
                    <button
                      className={
                        'btn full ' + (selected === v.id ? 'subtle' : 'outline')
                      }
                      onClick={() => {
                        setSelected(v.id);
                        navigate('Mi espacio');
                      }}
                    >
                      {selected === v.id
                        ? 'Continuar con ' + v.name
                        : 'Elegir a ' + v.name}
                      <ArrowRight size={17} />
                    </button>
                  </article>
                ))}
              </div>
            </>
          )}
          {page === 'Soulink Cards' && (
            <div className="adapt-layout">
              <section className="panel">
                <div className="panel-heading">
                  <span className="soft-icon">
                    <Layers3 size={24} />
                  </span>
                  <div>
                    <h2>La actividad original</h2>
                    <p>Vamos a hacerla más accesible.</p>
                  </div>
                </div>
                <label className="field-label" htmlFor="source">
                  ¿Qué van a hacer?
                </label>
                <textarea
                  id="source"
                  maxLength={4000}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  rows={6}
                  placeholder="Describe libremente la actividad, el juego o los retos que quieres preparar…"
                />
                <label className="field-label" htmlFor="cards-goal">
                  ¿Qué quieres trabajar?
                </label>
                <textarea
                  id="cards-goal"
                  maxLength={1000}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  rows={3}
                  placeholder="Describe el aprendizaje o propósito de la actividad…"
                />
                <label className="field-label" htmlFor="cards-step-count">
                  Cantidad de pasos
                </label>
                <select
                  id="cards-step-count"
                  value={selectedStepCount}
                  onChange={(e) => setStepCount(Number(e.target.value))}
                >
                  {stepOptions.map((count) => (
                    <option key={count} value={count}>
                      {count} pasos
                    </option>
                  ))}
                </select>
                <div className="helper-note">
                  <Info size={17} />
                  <p>
                    Se usarán las preferencias de {p.name}. Revisa los pasos
                    antes de empezar.
                  </p>
                </div>
                <button
                  className="btn primary full"
                  disabled={busy || !source.trim() || !goal.trim()}
                  onClick={generate}
                >
                  {busy ? (
                    <LoaderCircle className="spin" size={18} />
                  ) : (
                    <ArrowRight size={18} />
                  )}{' '}
                  {busy ? 'Preparando los pasos…' : 'Adaptar actividad'}
                </button>
                <p className="privacy-caption">
                  Las instrucciones y los datos educativos se procesan con
                  Ollama en esta computadora. No se envía el nombre ni se usa un
                  servicio de IA en la nube.
                </p>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
              </section>
              <aside className="adapt-guide">
                <img
                  src="/media/counting.webp"
                  alt="Estrellas y fichas de madera sobre una mesa"
                  width={960}
                  height={960}
                />
                <div>
                  <span className="category-label">
                    MENOS PRISA. MÁS ESPACIO.
                  </span>
                  <h2>
                    El mismo objetivo,
                    <br />
                    paso a paso.
                  </h2>
                  <ul>
                    <li>
                      <Check size={17} />
                      Instrucciones más claras
                    </li>
                    <li>
                      <Check size={17} />
                      Tiempo para hacer pausas
                    </li>
                    <li>
                      <Check size={17} />
                      Apoyos que le resulten familiares
                    </li>
                  </ul>
                </div>
              </aside>
            </div>
          )}
          {page === 'Progreso' && (
            <div className="progress-layout">
              <section className="panel">
                <div className="section-heading">
                  <h2>El recorrido de {p.name}</h2>
                  <span className="count-pill">{history.length}</span>
                </div>
                {!history.length ? (
                  <div className="empty-state">
                    <span className="soft-icon">
                      <Footprints size={28} />
                    </span>
                    <h3>El primer paso está por llegar.</h3>
                    <p>
                      Después de una actividad, cuéntanos cómo fue. Las
                      observaciones aparecerán aquí.
                    </p>
                    <button
                      className="btn primary"
                      onClick={() => navigate('Actividades')}
                    >
                      Elegir una actividad
                      <ArrowRight size={17} />
                    </button>
                  </div>
                ) : (
                  <ol className="history-list">
                    {history
                      .slice()
                      .reverse()
                      .map((r) => (
                        <li key={r.id}>
                          <span className="history-dot">
                            <Check size={17} />
                          </span>
                          <div>
                            <h3>{r.title}</h3>
                            <p>{r.outcome}</p>
                            <time>
                              {new Date(r.date).toLocaleDateString('es-MX', {
                                day: 'numeric',
                                month: 'long',
                              })}{' '}
                              · {r.role}
                            </time>
                          </div>
                        </li>
                      ))}
                  </ol>
                )}
              </section>
              <section className="rhythm-card">
                <span className="category-label">PARA LA PRÓXIMA VEZ</span>
                <h2>{plan.label}</h2>
                <p>{plan.description}</p>
                <dl>
                  <dt>Tiempo sugerido</dt>
                  <dd>{plan.minutes} minutos</dd>
                  <dt>Pasos</dt>
                  <dd>{plan.steps}, con espacio para pausar</dd>
                  <dt>Descansos</dt>
                  <dd>{plan.breaks}</dd>
                </dl>
                <button className="btn primary full" onClick={create}>
                  Preparar otra actividad
                  <ArrowRight size={17} />
                </button>
              </section>
            </div>
          )}
          {page === 'Configuración' && (
            <div className="settings-layout">
              <section className="panel">
                <h2>Preferencias</h2>
                <label className="setting-row">
                  <span>
                    <b>Mi espacio</b>
                    <small>Etiqueta de las observaciones que registres.</small>
                  </span>
                  <select
                    aria-label="Mi espacio"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option>Docente</option>
                    <option>Familia</option>
                  </select>
                </label>
                <div className="setting-row">
                  <span>
                    <b>Preparación de actividades</b>
                    <small>{aiStatus}</small>
                  </span>
                  <span
                    className={'status-dot ' + (aiReady ? 'connected' : '')}
                  />
                </div>
              </section>
              <section className="panel">
                <h2>Tu aplicación</h2>
                <p>SOULINK 1.0.1</p>
                <button
                  className="btn outline full"
                  onClick={() => {
                    const url = new URL(window.location.href);
                    url.searchParams.set(
                      'soulink-refresh',
                      Date.now().toString(),
                    );
                    window.location.replace(url.toString());
                  }}
                >
                  Actualizar aplicación
                  <ArrowRight size={17} />
                </button>
              </section>
              <section className="panel">
                <h2>Tus datos</h2>
                <div className="settings-info">
                  <ShieldCheck size={22} />
                  <div>
                    <h3>En este dispositivo</h3>
                    <p>
                      Los perfiles y resultados se guardan en este navegador. No
                      se sincronizan con otros teléfonos. Esta versión es de
                      prueba: usa datos ficticios.
                    </p>
                  </div>
                </div>
                <div className="settings-info">
                  <Wifi size={22} />
                  <div>
                    <h3>Conexión</h3>
                    <p>
                      Crear y adaptar actividades requiere internet. Si accedes
                      con el QR local, mantén la computadora encendida y
                      conectada a la misma red.
                    </p>
                  </div>
                </div>
                <div className="settings-info">
                  <Info size={22} />
                  <div>
                    <h3>Una ayuda para acompañar</h3>
                    <p>
                      Las propuestas se preparan con IA y necesitan revisión
                      adulta. Soulink es apoyo educativo; no diagnostica ni
                      sustituye atención profesional.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}
          <footer>
            Hecho para aprender juntos.<span>Guardado en este dispositivo</span>
          </footer>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Navegación móvil">
        {nav.map((n) => (
          <button
            key={n.name}
            aria-current={page === n.name ? 'page' : undefined}
            className={page === n.name ? 'active' : ''}
            onClick={() => navigate(n.name)}
          >
            <n.icon size={22} strokeWidth={page === n.name ? 2.2 : 1.7} />
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
      <Dialog
        open={modal !== ''}
        onOpenChange={(v) => {
          if (!v && !busy) setModal('');
        }}
      >
        <DialogContent
          presentation="sheet"
          className={
            'soulink-dialog' +
            (modal === 'choose-profile' ? ' profile-picker-dialog' : '')
          }
          showCloseButton={!busy}
        >
          <span className="sheet-handle" />
          <DialogTitle>
            {modal === 'choose-profile'
              ? '¿Con quién aprendemos hoy?'
              : modal === 'profile'
                ? 'Su forma de aprender'
                : modal === 'create'
                  ? 'Preparemos algo juntos.'
                  : active?.title || 'Actividad'}
          </DialogTitle>
          <DialogDescription>
            {modal === 'choose-profile'
              ? 'Elige un perfil para ver sus actividades y progreso.'
              : modal === 'profile'
                ? 'Cuéntanos lo que le gusta y lo que le ayuda.'
                : modal === 'create'
                  ? 'Una actividad a la medida de ' + p.name + '.'
                  : 'Acompaña a ' + p.name + ' y avancen a su ritmo.'}
          </DialogDescription>
          {modal === 'choose-profile' && (
            <div className="profile-picker">
              <div
                className="profile-picker-list"
                role="group"
                aria-label="Perfiles disponibles"
              >
                {profiles.map((profile) => (
                  <button
                    key={profile.id}
                    className={
                      'profile-choice' +
                      (selected === profile.id ? ' is-selected' : '')
                    }
                    aria-pressed={selected === profile.id}
                    onClick={() => {
                      setSelected(profile.id);
                      setError('');
                      setModal('');
                    }}
                  >
                    <span
                      className={'profile-dot large ' + profile.color}
                      aria-hidden="true"
                    >
                      {profile.name[0]}
                    </span>
                    <span className="profile-choice-copy">
                      <b>{profile.name}</b>
                      <span>
                        {profile.age} años
                        {selected === profile.id ? ' · Perfil actual' : ''}
                      </span>
                    </span>
                    <span className="profile-choice-check" aria-hidden="true">
                      {selected === profile.id && (
                        <Check size={17} strokeWidth={2.5} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <button
                className="profile-manage"
                onClick={() => {
                  setModal('');
                  navigate('Perfiles');
                }}
              >
                <Users size={18} aria-hidden="true" />
                Gestionar perfiles
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          )}
          {modal === 'create' && (
            <div className="form-stack">
              <label htmlFor="source">¿Qué van a hacer?</label>
              <textarea
                id="source"
                required
                maxLength={4000}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                rows={4}
                placeholder="Describe libremente el juego, la historia o los retos que quieres preparar…"
              />
              <label htmlFor="goal">¿Qué quieres trabajar?</label>
              <textarea
                id="goal"
                required
                maxLength={1000}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                rows={3}
                placeholder="¿Qué aprendizaje o propósito te gustaría trabajar?"
              />
              <label htmlFor="kind">Tipo de actividad</label>
              <select
                id="kind"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {[
                  'Actividad educativa',
                  'Historia social',
                  'Rutina',
                  'Material visual',
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <label htmlFor="step-count">Cantidad de pasos</label>
              <select
                id="step-count"
                value={selectedStepCount}
                onChange={(e) => setStepCount(Number(e.target.value))}
              >
                {stepOptions.map((count) => (
                  <option key={count} value={count}>
                    {count} pasos
                  </option>
                ))}
              </select>
              <div className="preparation-summary">
                <span className={'profile-dot ' + p.color}>{p.name[0]}</span>
                <div>
                  <b>Pensada para {p.name}</b>
                  <p>
                    {plan.minutes} minutos · {selectedStepCount} pasos · Sin
                    prisa
                  </p>
                </div>
              </div>
              <button
                className="btn primary full"
                disabled={busy || !source.trim() || !goal.trim()}
                onClick={generate}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={18} />
                ) : (
                  <ArrowRight size={18} />
                )}{' '}
                {busy ? 'Preparando tu actividad…' : 'Preparar actividad'}
              </button>
              <p className="privacy-caption">
                Los datos del perfil y tus instrucciones se procesan con Qwen3
                en Ollama local. No se envían a servicios de IA en la nube ni se
                incluye el nombre. Revisa la actividad antes de usarla.
              </p>
              {!online && (
                <p className="helper-note">
                  Sin internet. Ollama puede seguir funcionando localmente si
                  está abierto en esta computadora.
                </p>
              )}
              {!aiReady && (
                <p className="helper-note">
                  {aiStatus} También puedes empezar con una actividad incluida.
                </p>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="text-button centered"
                disabled={busy}
                onClick={() =>
                  openActivity(
                    examples[
                      goal.toLowerCase().includes('conteo')
                        ? 2
                        : goal.toLowerCase().includes('rutina')
                          ? 1
                          : 0
                    ],
                  )
                }
              >
                Usar una actividad incluida
                <ChevronRight size={15} />
              </button>
            </div>
          )}
          {modal === 'profile' && (
            <form className="form-stack" onSubmit={saveProfile}>
              <div className="form-two">
                <label>
                  Alias
                  <input
                    required
                    maxLength={24}
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Edad
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min={3}
                    max={17}
                    value={draft.age}
                    onChange={(e) =>
                      setDraft({ ...draft, age: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              {(
                [
                  { key: 'goal', label: 'Objetivo educativo' },
                  { key: 'interests', label: 'Intereses' },
                  { key: 'skills', label: 'Fortalezas y habilidades' },
                  { key: 'preferences', label: 'Preferencias de aprendizaje' },
                ] as const
              ).map((f) => (
                <label key={f.key}>
                  {f.label}
                  <input
                    required
                    maxLength={180}
                    value={draft[f.key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [f.key]: e.target.value })
                    }
                  />
                </label>
              ))}
              <label htmlFor="support">Nivel de apoyo</label>
              <select
                id="support"
                value={draft.support}
                onChange={(e) =>
                  setDraft({ ...draft, support: e.target.value })
                }
              >
                {[
                  'Acompañamiento ocasional',
                  'Acompañamiento frecuente',
                  'Acompañamiento continuo',
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <button className="btn primary full" type="submit">
                Guardar perfil
                <Check size={18} />
              </button>
            </form>
          )}
          {modal === 'activity' && active && (
            <div className="activity-detail">
              {step < 0 ? (
                <>
                  <img
                    className="detail-cover"
                    src={cover(active)}
                    alt="Portada ilustrativa de la actividad"
                    width={960}
                    height={960}
                  />
                  <div className="detail-tags">
                    <span>
                      <Clock3 size={15} />
                      {active.minutes} min
                    </span>
                    <span>{active.steps.length} retos</span>
                    {active.ageRange && <span>{active.ageRange}</span>}
                    {active.skill && <span>{active.skill}</span>}
                    <span>
                      {active.origin === 'IA'
                        ? 'Propuesta con IA'
                        : 'Actividad incluida'}
                    </span>
                  </div>
                  <p>{active.description}</p>
                  {active.instructions && (
                    <>
                      <h3>¿Cómo jugamos?</h3>
                      <p>{active.instructions}</p>
                    </>
                  )}
                  <h3>Antes de empezar</h3>
                  <p>{active.materials}</p>
                  <ol className="steps-preview">
                    {active.steps.map((s, i) => (
                      <li key={i}>
                        <span>{i + 1}</span>
                        {s}
                      </li>
                    ))}
                  </ol>
                  <div className="helper-note">
                    <Info size={18} />
                    <p>{active.adaptation}</p>
                  </div>
                  <button
                    className="btn primary full"
                    onClick={() => changeStep(0)}
                  >
                    Comenzar juntos
                    <ArrowRight size={18} />
                  </button>
                </>
              ) : step < active.steps.length ? (
                <>
                  <div className="step-heading">
                    <span>
                      Paso {step + 1} de {active.steps.length}
                    </span>
                    <span>A su ritmo</span>
                  </div>
                  <div
                    className="step-track"
                    role="progressbar"
                    aria-label="Progreso de la actividad"
                    aria-valuemin={0}
                    aria-valuemax={active.steps.length}
                    aria-valuenow={step + 1}
                  >
                    {active.steps.map((_, i) => (
                      <span key={i} className={i <= step ? 'done' : ''} />
                    ))}
                  </div>
                  {active.id === 'emotions' && (
                    <img
                      className="emotion-support"
                      src="/media/emotions.webp"
                      alt="Tres expresiones ilustradas: alegría, calma y sorpresa"
                      width={960}
                      height={960}
                    />
                  )}
                  <div className="activity-step">
                    <span>{String(step + 1).padStart(2, '0')}</span>
                    <h2>{active.steps[step]}</h2>
                  </div>
                  {currentExercise?.options.length ? (
                    <div className="feedback-options">
                      {currentExercise.options.map((option) => (
                        <button
                          key={option}
                          className="feedback-button"
                          aria-pressed={selectedAnswer === option}
                          onClick={() =>
                            answerExercise(currentExercise, option)
                          }
                        >
                          {option}
                          <ChevronRight size={18} />
                        </button>
                      ))}
                    </div>
                  ) : currentExercise?.type === 'reflection' ? (
                    <p className="helper-note">
                      No hay respuestas correctas o incorrectas; cada persona
                      puede compartir lo que siente o pasar.
                    </p>
                  ) : currentExercise?.type === 'interactive' ? (
                    <p className="helper-note">
                      Elige una opción para descubrir qué puede pasar. No se
                      califica; cada elección ayuda a aprender.
                    </p>
                  ) : null}
                  {answerFeedback && (
                    <output className="step-note">{answerFeedback}</output>
                  )}
                  {requiresCorrectAnswer && !canAdvance && (
                    <output className="helper-note">
                      Elige la opción que mejor respeta el orden o la regla para
                      continuar. Puedes intentarlo de nuevo.
                    </output>
                  )}
                  <p className="step-note">
                    Pueden pausar cuando lo necesiten.
                  </p>
                  <div className="button-row">
                    <button
                      className="btn outline"
                      onClick={() => changeStep(Math.max(-1, step - 1))}
                    >
                      <ChevronLeft size={18} />
                      Anterior
                    </button>
                    <button
                      className="btn primary"
                      disabled={!canAdvance}
                      onClick={() => changeStep(step + 1)}
                    >
                      {step === active.steps.length - 1
                        ? 'Terminar'
                        : 'Siguiente'}
                      <ArrowRight size={18} />
                    </button>
                  </div>
                  <button
                    className="text-button centered"
                    onClick={() => changeStep(active.steps.length)}
                  >
                    Terminar por ahora
                  </button>
                </>
              ) : (
                <>
                  <div className="feedback-heading">
                    <span className="soft-icon">
                      <Check size={28} />
                    </span>
                    <h2>¿Cómo les fue?</h2>
                    <p>
                      {active.completionMessage ||
                        'Cada experiencia nos ayuda a preparar la siguiente.'}
                    </p>
                  </div>
                  <div className="feedback-options">
                    {[
                      'La completó',
                      'Necesitó apoyo',
                      'Perdió interés',
                      'Fue demasiado fácil',
                      'Fue demasiado difícil',
                    ].map((v) => (
                      <button
                        key={v}
                        className="feedback-button"
                        onClick={() => feedback(v)}
                      >
                        {v}
                        <ChevronRight size={18} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          <span>{toast}</span>
          <button
            className="icon-button"
            onClick={() => setToast('')}
            aria-label="Cerrar aviso"
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
