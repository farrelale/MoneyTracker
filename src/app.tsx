import { useState } from 'preact/hooks';
import Router from 'preact-router';
import { Home } from './pages/Home';
import { Transactions } from './pages/Transactions';
import { AddTransaction } from './pages/AddTransaction';
import { EditTransaction } from './pages/EditTransaction';
import { Stats } from './pages/Stats';
import { Pockets } from './pages/Pockets';
import { PocketDetail } from './pages/PocketDetail';
import { PocketForm } from './pages/PocketForm';
import { Categories } from './pages/Categories';
import { CategoryForm } from './pages/CategoryForm';
import { Budget } from './pages/Budget';
import { BudgetForm } from './pages/BudgetForm';
import { More } from './pages/More';
import { Settings } from './pages/Settings';
import { AppSettings } from './pages/AppSettings';
import { BottomNav } from './components/BottomNav';
import { FloatingAddButton } from './components/FloatingAddButton';

export function App() {
  const [currentPath, setCurrentPath] = useState('/');
  
  const handleRoute = (e: any) => {
    setCurrentPath(e.url);
  };
  
  return (
    <div class="app">
      <main class="main-content">
        <Router onChange={handleRoute}>
          <Home path="/" />
          <Transactions path="/transactions" />
          <AddTransaction path="/transactions/add" />
          <EditTransaction path="/transactions/edit/:id" />
          <Stats path="/stats" />
          <Pockets path="/pockets" />
          <PocketDetail path="/pockets/:id" />
          <PocketForm path="/pockets/new" />
          <PocketForm path="/pockets/:id/edit" />
          <Categories path="/categories" />
          <CategoryForm path="/categories/new" />
          <CategoryForm path="/categories/:id/edit" />
          <Budget path="/budget" />
          <BudgetForm path="/budget/new" />
          <BudgetForm path="/budget/:id/edit" />
          <More path="/more" />
          <Settings path="/settings" />
          <AppSettings path="/app-settings" />
        </Router>
      </main>
      <FloatingAddButton currentPath={currentPath} />
      <BottomNav currentPath={currentPath} />
    </div>
  );
}
