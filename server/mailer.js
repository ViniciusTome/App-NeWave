// Envio de email. Um "mailer" é qualquer objeto com `async send({ to, subject, text })`.
//
// Por enquanto só existe o mailer de console, que NÃO envia nada: no modo de
// desenvolvimento ele imprime o email no terminal do servidor (é de lá que você
// copia o link de "esqueci a senha"). Para enviar de verdade, crie outro mailer
// com o mesmo formato (SMTP, Resend, SendGrid...) e passe em createApp({ mailer }).
export function createConsoleMailer({ showContent = false } = {}) {
  return {
    async send({ to, subject, text }) {
      if (!showContent) {
        // Em produção não imprimimos o conteúdo: o link seria uma senha nos logs.
        console.warn('Nenhum provedor de email configurado: um email NÃO foi enviado.')
        return
      }
      console.log(
        [
          '',
          '=== EMAIL (modo desenvolvimento: nada foi enviado de verdade) ===',
          `Para: ${to}`,
          `Assunto: ${subject}`,
          '',
          text,
          '================================================================',
          '',
        ].join('\n'),
      )
    },
  }
}

export function passwordResetMessage({ name, link }) {
  const firstName = String(name).trim().split(/\s+/)[0]
  return {
    subject: 'Redefinição de senha do NeWave',
    text: [
      `Olá, ${firstName}!`,
      '',
      'Recebemos um pedido para redefinir a senha da sua conta no NeWave.',
      'Para escolher uma nova senha, abra o link abaixo (ele vale por 1 hora e só funciona uma vez):',
      '',
      link,
      '',
      'Se você não fez esse pedido, pode ignorar este email: sua senha continua a mesma.',
    ].join('\n'),
  }
}

// Resend (DEC-L34): envio de verdade, ligado pela configuração do servidor (RESEND_API_KEY e EMAIL_FROM).
// Sem a chave, o app usa o mailer de console (os links aparecem no terminal)
export function createResendMailer({ apiKey, from, fetchImpl = fetch }) {
  return {
    async send({ to, subject, text }) {
      const resposta = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to, subject, text }),
      })
      if (!resposta.ok) throw new Error(`Resend respondeu ${resposta.status}`)
    },
  }
}

export function emailConfirmationMessage({ name, link }) {
  const firstName = String(name).trim().split(/\s+/)[0]
  return {
    subject: 'Confirme o seu email no NeWave',
    text: [
      `Olá, ${firstName}!`,
      '',
      'Para ativar a sua conta no NeWave, confirme o seu email abrindo o link abaixo (ele vale por 2 dias):',
      '',
      link,
      '',
      'Se você não criou uma conta no NeWave, ignore este email.',
    ].join('\n'),
  }
}
