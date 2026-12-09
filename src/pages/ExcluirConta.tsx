import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Database,
  Mail,
  ShieldCheck,
  Trash2,
  UserX,
} from "lucide-react";
import { APP_NAME } from "@/lib/brand";

const CONTACT_EMAIL = "timejusto.app@gmail.com";

export default function ExcluirConta() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Trash2 className="h-6 w-6 text-destructive" />
          Excluir minha conta
        </h2>
        <p className="text-sm text-muted-foreground">
          Como apagar sua conta do {APP_NAME} e todos os dados ligados a ela.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-5 text-sm leading-relaxed">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <UserX className="h-4 w-4" />
            Excluir a conta inteira
          </h3>
          <p className="text-muted-foreground">
            Pelo próprio aplicativo, com a conta aberta:
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Abra o {APP_NAME} e entre na sua conta.</li>
            <li>
              Vá em <strong>Configurações</strong>.
            </li>
            <li>
              Na seção <strong>Minha conta</strong>, toque em{" "}
              <strong>Excluir minha conta</strong> e confirme.
            </li>
          </ol>
          <p className="text-muted-foreground">
            Ou envie um e-mail para{" "}
            <a
              className="font-medium text-primary underline underline-offset-4"
              href={`mailto:${CONTACT_EMAIL}`}
            >
              {CONTACT_EMAIL}
            </a>{" "}
            a partir do endereço cadastrado, pedindo a exclusão da conta.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Database className="h-4 w-4" />
            Apagar só os dados (mantendo a conta)
          </h3>
          <p className="text-muted-foreground">
            Para apagar apenas jogadores, partidas e histórico e continuar com a
            conta, abra <strong>Configurações</strong> e use a{" "}
            <strong>Zona de perigo</strong> →{" "}
            <strong>Apagar todos os dados</strong>. A conta, o e-mail e a senha
            continuam valendo.
          </p>
          <p className="text-muted-foreground">
            Detalhes em{" "}
            <Link
              className="font-medium text-primary underline underline-offset-4"
              to="/excluir-dados"
            >
              Excluir dados
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            O que é apagado
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>o e-mail e a conta de acesso (com a senha);</li>
            <li>as fotos dos jogadores enviadas por você;</li>
            <li>seu perfil e a situação do plano;</li>
            <li>
              jogadores, configurações, sorteio atual, partidas e histórico;
            </li>
            <li>
              a cópia desses dados na nuvem e o backup ligado à conta;
            </li>
            <li>a cópia guardada no aparelho.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            O que é mantido
          </h3>
          <p className="text-muted-foreground">
            Nada da sua conta ou do seu grupo. Registros técnicos de segurança
            (data e hora de acesso) são apagados em até 30 dias.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Mail className="h-4 w-4" />
            Prazo de atendimento
          </h3>
          <p className="text-muted-foreground">
            Pelo aplicativo a exclusão é imediata. Pedidos por e-mail são
            atendidos em até 7 dias, com confirmação por e-mail.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/excluir-dados"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Database className="h-4 w-4" />
          Excluir dados
        </Link>
        <Link
          to="/privacidade"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <ShieldCheck className="h-4 w-4" />
          Política de Privacidade
        </Link>
        <Link
          to="/entrar"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Ir para o app
        </Link>
      </div>
    </div>
  );
}
