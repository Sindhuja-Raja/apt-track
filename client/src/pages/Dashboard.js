import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import axios from 'axios';
import 'react-toastify/dist/ReactToastify.css';
import './Dashboard.css';
import { Book, PersonCircle, BoxArrowRight, ArrowRight, Moon, Sun } from 'react-bootstrap-icons';

function Dashboard() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState('');
  const [loadingUser, setLoadingUser] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    const first = parts[0]?.[0] || '';
    const second = parts[1]?.[0] || '';
    return (first + second).toUpperCase() || 'U';
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    axios.get('http://localhost:5000/api/auth/profile', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
    .then((res) => {
      const user = res.data;
      setUserName(user.firstName ? `${user.firstName} ${user.lastName}` : user.email?.split('@')[0] || 'User');
      setLoadingUser(false);
    })
    .catch((err) => {
      console.error('Error fetching profile:', err);
      toast.error('Session expired. Please log in again.');
      localStorage.removeItem('token');
      setTimeout(() => navigate('/login'), 1500);
    });
  }, [navigate]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleSignOut = () => {
    localStorage.removeItem('token');
    toast.success('👋 Signed out successfully!');
    setTimeout(() => navigate('/login'), 1500);
  };

  const features = [
    {
      title: 'Review',
      description: 'Review your attempted questions and solutions.',
      icon: <Book size={32} />,
      onClick: () => navigate('/Review'),
      highlight: true
    },
    {
      title: 'Profile',
      description: 'View and manage your personal details.',
      icon: <PersonCircle size={32} />,
      onClick: () => navigate('/profile')
    }
  ];

  return (
    <div className={`modern-dashboard ${theme === 'dark' ? 'dark' : ''}`}>
      <div className="bg-pattern" aria-hidden="true" />
      <div className="brand-mark" aria-hidden="true" />
      <div className="top-bar">
        <div className="welcome-text" aria-live="polite">
          {loadingUser ? 'Loading your dashboard…' : `👋 Welcome, ${userName}`}
        </div>
        <div className="user-chip" title={userName} aria-label={`Current user ${userName}`}>
          <div className="avatar" aria-hidden="true">{getInitials(userName)}</div>
          <span className="user-name">{userName || 'User'}</span>
        </div>
        <button
          className="theme-toggle"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="signout-btn" onClick={handleSignOut}>
          <BoxArrowRight className="me-1" /> Sign Out
        </button>
      </div>

      <div className="dashboard-shell">
        <div className="hero">
          <div className="hero-badge">AptiTrack</div>
          <h1 className="hero-title">Level up your aptitude with guided practice</h1>
          <p className="hero-text">Small, consistent steps lead to big results. We’re here to help you practice smarter and track progress.</p>
          <div className="cta-row" role="group" aria-label="Primary actions">
            <button className="primary-btn" onClick={() => navigate('/practice')}>
              Start Practicing <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button className="ghost-btn" onClick={() => navigate('/Tracking')}>
              View Progress
            </button>
          </div>
        </div>

        <div className="stats-grid" aria-label="Quick stats">
          <div className="stat-card" role="status">
            <div className="stat-value">12</div>
            <div className="stat-label">Attempts this week</div>
          </div>
          <div className="stat-card" role="status">
            <div className="stat-value">86%</div>
            <div className="stat-label">Avg. accuracy</div>
          </div>
          <div className="stat-card" role="status">
            <div className="stat-value">5</div>
            <div className="stat-label">Day streak</div>
          </div>
        </div>

        <div className="feature-grid">
          {features.map((item, index) => (
            <div
              className={`feature-card ${item.highlight ? 'is-highlighted' : ''}`}
              key={index}
              role="button"
              tabIndex={0}
              onClick={item.onClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') item.onClick();
              }}
              aria-label={`${item.title}: ${item.description}`}
            >
              <div className="icon-box">{item.icon}</div>
              <h5>{item.title}</h5>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
      </div>

      <ToastContainer position="top-right" autoClose={1500} />
    </div>
  );
}

export default Dashboard;
