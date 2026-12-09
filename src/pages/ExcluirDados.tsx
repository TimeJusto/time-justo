import { Link } from "react-router-dom";
import { ArrowLeft, Database, Mail, ShieldCheck, Trash2, UserX } from "lucide-react";
import { APP_NAME } from "@/lib/brand";

const CONTACT_EMAIL = "timejusto.app@gmail.com";

export default function ExcluirDados() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Database className="h-6 w-6 text-destructive" />
          Excluir dados
        </h2>
        <p className="text-sm text-muted-foreground">
          Como apagar os dados do seu grupo no {APP_NAME} sem excluir a conta.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-5 text-sm leading-relaxed">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Trash2 className="h-4 w-4" />
            Apagar os dados pelo aplicativo
          </h3>
          <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Abra o {APP_NAME} e entre na sua conta.</li>
            <li>
              Vá em <strong>Configurações</strong>.
            </li>
            <li>
              Na <strong>Zona de perigo</strong>, toque em{" "}
              <strong>Apagar todos os dados</strong> e confirme.
            </li>
          </ol>
          <p className="text-muted-foreground">
            A ação é imediata e não pode ser desfeita. A sua conta continua
            existindo: você segue entrando com o mesmo e-mail e senha.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            O que é apagado
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              jogadores cadastrados (nome, posição, estrelas e confirmação) e as
              fotos enviadas para eles;
            </li>
            <li>
              configurações do grupo (nome, logo, times, jogadores por time e
              ajustes do sorteio);
            </li>
            <li>sorteio atual;</li>
            <li>partidas e histórico de sorteios;</li>
            <li>
              a cópia desses dados na nuvem e o backup ligado à conta, quando
              houver;
            </li>
            <li>a cópia guardada no aparelho.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            O que é mantido
          </h3>
          <p className="text-muted-foreground">
            A conta de acesso (e-mail e senha) e a situação do plano. Nenhum
            dado do grupo é mantido. Registros técnicos de segurança (data e hora
            de acesso) são apagados em até 30 dias.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <UserX className="h-4 w-4" />
            Quero apagar a conta inteira
          </h3>
          <p className="text-muted-foreground">
            Para remover também o e-mail e o acesso, use{" "}
            <Link
              className="font-medium text-primary underline underline-offset-4"
              to="/excluir-conta"
            >
              Excluir minha conta
            </Link>{" "}
            em Configurações → Minha conta, ou siga as instruções da página de
            exclusão de conta.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Mail className="h-4 w-4" />
            Pedido por e-mail
          </h3>
          <p className="text-muted-foreground">
            Se não conseguir entrar no app, envie um e-mail para{" "}
            <a
              className="font-medium text-primary underline underline-offset-4"
              href={`mailto:${CONTACT_EMAIL}`}
            >
              {CONTACT_EMAIL}
            </a>{" "}
            a partir do endereço cadastrado, informando se quer apagar só os
            dados ou a conta inteira. O atendimento é feito em até 7 dias, com
            confirmação por e-mail.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/excluir-conta"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Trash2 className="h-4 w-4" />
          Excluir minha conta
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
