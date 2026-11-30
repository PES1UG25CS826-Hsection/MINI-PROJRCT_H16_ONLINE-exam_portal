import { useEffect } from 'react';
import { match, navigate, usePath } from './lib/router';
import { useSession } from './lib/session';
import Shell from './components/Shell';
import { Button, Empty } from './components/ui';
import Auth from './pages/Auth';
import Profile from './pages/Profile';
import StudentHome from './pages/student/StudentHome';
import ExamRunner from './pages/student/ExamRunner';
import ResultPage from './pages/student/ResultPage';
import StudentResults from './pages/student/StudentResults';
import TeacherHome from './pages/teacher/TeacherHome';
import ExamList from './pages/teacher/ExamList';
import ExamEditor, { NewExam } from './pages/teacher/ExamEditor';
import ExamReport from './pages/teacher/ExamReport';
import QuestionBank from './pages/teacher/QuestionBank';
import Groups from './pages/teacher/Groups';
import AllResults from './pages/teacher/AllResults';
import AdminHome from './pages/admin/AdminHome';
import Users from './pages/admin/Users';
import Activity from './pages/admin/Activity';

const STAFF = ['TEACHER', 'ADMIN'];

// Each route: pattern, roles allowed, render(params).
const ROUTES = [
  { path: '/', roles: ['STUDENT'], render: () => <StudentHome /> },
  { path: '/', roles: ['TEACHER'], render: () => <TeacherHome /> },
  { path: '/', roles: ['ADMIN'], render: () => <AdminHome /> },
  { path: '/result/:id', roles: ['STUDENT'], render: (p) => <ResultPage attemptId={p.id} /> },
  { path: '/results', roles: ['STUDENT'], render: () => <StudentResults /> },
  { path: '/results', roles: STAFF, render: () => <AllResults /> },
  { path: '/exams', roles: STAFF, render: () => <ExamList /> },
  { path: '/exams/new', roles: STAFF, render: () => <NewExam /> },
  { path: '/exams/:id', roles: STAFF, render: (p) => <ExamEditor examId={p.id} /> },
  { path: '/exams/:id/report', roles: STAFF, render: (p) => <ExamReport examId={p.id} /> },
  { path: '/questions', roles: STAFF, render: () => <QuestionBank /> },
  { path: '/groups', roles: STAFF, render: () => <Groups /> },
  { path: '/users', roles: ['ADMIN'], render: () => <Users /> },
  { path: '/activity', roles: ['ADMIN'], render: () => <Activity /> },
  { path: '/profile', roles: ['STUDENT', ...STAFF], render: () => <Profile /> },
];

export default function App() {
  const { session, user } = useSession();
  const path = usePath();

  useEffect(() => {
    const titles = { '/': 'Home', '/results': 'Results', '/exams': 'Exams', '/questions': 'Question bank', '/groups': 'Student groups', '/users': 'Users', '/activity': 'Activity', '/profile': 'Profile' };
    document.title = `${titles[path] || 'Exam'} · Online Exam Portal`;
  }, [path]);

  if (!session) return <Auth />;

  // The exam runner is full-screen, without the sidebar.
  const attempt = match('/attempt/:id', path);
  if (attempt && user.role === 'STUDENT') return <ExamRunner key={attempt.id} attemptId={attempt.id} />;

  for (const route of ROUTES) {
    const params = match(route.path, path);
    if (params && route.roles.includes(user.role)) {
      return <Shell path={path}>{route.render(params)}</Shell>;
    }
  }
  return (
    <Shell path={path}>
      <Empty title="Page not found" action={<Button onClick={() => navigate('/')}>Go to the dashboard</Button>}>
        This page does not exist or your account cannot open it.
      </Empty>
    </Shell>
  );
}
