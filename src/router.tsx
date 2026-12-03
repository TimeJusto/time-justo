import { Navigate } from "react-router-dom";
import { Layout } from "@/components/layout";
import { RequireAuth } from "@/components/require-auth";
import Cadastro from "@/pages/Cadastro";
import ElencoDoDia from "@/pages/ElencoDoDia";
import Times from "@/pages/Times";
import Configuracoes from "@/pages/Configuracoes";
import Historico from "@/pages/Historico";
import Privacidade from "@/pages/Privacidade";
import Sobre from "@/pages/Sobre";
import Premium from "@/pages/Premium";
import Admin from "@/pages/Admin";
import Entrar from "@/pages/Entrar";
import CriarConta from "@/pages/CriarConta";
import EsqueciSenha from "@/pages/EsqueciSenha";
import RedefinirSenha from "@/pages/RedefinirSenha";
import ExcluirConta from "@/pages/ExcluirConta";
import ExcluirDados from "@/pages/ExcluirDados";
import Testar from "@/pages/Testar";
import Partidas from "@/pages/Partidas";
import NotFound from "@/pages/NotFound";

export const routers = [
  {
    path: "/",
    name: "app",
    element: <Layout />,
    children: [
      /* Telas públicas: entrar, criar conta, recuperar senha e páginas legais. */
      { path: "entrar", name: "entrar", element: <Entrar /> },
      { path: "criar-conta", name: "criar-conta", element: <CriarConta /> },
      { path: "esqueci-senha", name: "esqueci-senha", element: <EsqueciSenha /> },
      { path: "redefinir-senha", name: "redefinir-senha", element: <RedefinirSenha /> },
      { path: "privacidade", name: "privacidade", element: <Privacidade /> },
      { path: "sobre", name: "sobre", element: <Sobre /> },
      { path: "excluir-conta", name: "excluir-conta", element: <ExcluirConta /> },
      { path: "excluir-dados", name: "excluir-dados", element: <ExcluirDados /> },
      { path: "testar", name: "testar", element: <Testar /> },

      /* Todo o app exige sessão válida, inclusive no plano Grátis. */
      {
        element: <RequireAuth />,
        children: [
          {
            index: true,
            name: "home",
            element: <Navigate to="/times" replace />,
          },
          { path: "cadastro", name: "cadastro", element: <Cadastro /> },
          { path: "elenco", name: "elenco", element: <ElencoDoDia /> },
          { path: "times", name: "times", element: <Times /> },
          { path: "configuracoes", name: "configuracoes", element: <Configuracoes /> },
          { path: "partidas", name: "partidas", element: <Partidas /> },
          { path: "historico", name: "historico", element: <Historico /> },
          { path: "premium", name: "premium", element: <Premium /> },
          { path: "admin", name: "admin", element: <Admin /> },
        ],
      },
    ],
  },
  /* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */
  {
    element: <RequireAuth />,
    children: [{ path: "*", name: "404", element: <NotFound /> }],
  },
];

declare global {
  interface Window {
    __routers__: typeof routers;
  }
}

window.__routers__ = routers;
