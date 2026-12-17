import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
export function Layout() {
  const user = useAuth(s => s.user); const logout = useAuth(s => s.logout); const navigate = useNavigate(); const { pathname } = useLocation(); const home = ['/', '/login', '/register', '/trips'].includes(pathname) || pathname.startsWith('/trips/') || pathname === '/community' || pathname === '/memories' || pathname.startsWith('/memories/')
  return <>{!home && <header className={`site-header${home ? ' site-header--home' : ''}`}><Link className="brand" to="/">Wander.</Link><nav aria-label="主导航"><NavLink to="/trips">Trips</NavLink><NavLink to="/explore">Explore</NavLink><NavLink to="/memories">Memories</NavLink></nav><div className="header-account">{user ? <><span>Hi, {user.nickname}</span><button className="text-button" onClick={() => { logout(); navigate('/') }}>退出</button></> : <Link to="/login">登录 / 注册</Link>}</div></header>}<main><Outlet /></main>{!home && <footer><span className="brand">Wander.</span><span>Collect moments, not miles.</span><span>© 2026 Wander</span></footer>}</>
}
