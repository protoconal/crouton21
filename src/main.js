import { mount } from 'svelte';
import App from './App.svelte';
import CroutonIndex from './CroutonIndex.svelte';
import './app.css';

const isArgPage =
  window.location.pathname === '/thecrustremembers/' ||
  window.location.pathname === '/thecrustremembers';

mount(isArgPage ? App : CroutonIndex, {
  target: document.getElementById('app'),
});
