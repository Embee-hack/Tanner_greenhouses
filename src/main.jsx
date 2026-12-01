import { readWorkspacePreferences } from '@/lib/workspacePreferences';
const workspacePreferences = readWorkspacePreferences();
document.documentElement.dataset.density=workspacePreferences.density;
document.documentElement.dataset.readingSize=workspacePreferences.textSize;
document.documentElement.classList.toggle('dark', localStorage.getItem('tanner-appearance') === 'dark');
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import '@/semantic-colors.css'
import '@/surfaces.css'
import '@/module-colors.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)
