import { Route, Switch, useLocation } from "wouter";
import Checkout from "./pages/checkout";
import Index from "./pages/index";
import { SiteSound } from "./components/site-sound";
import { Provider } from "./components/provider";
import { AgentFeedback } from "@runablehq/website-runtime";

function App() {
  const [location] = useLocation();
  return (
    <Provider>
      <Switch>
        <Route path="/checkout" component={Checkout} />
        <Route path="/" component={Index} />
      </Switch>
      <SiteSound storefront={location === "/"} />
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
    </Provider>
  );
}

export default App;
