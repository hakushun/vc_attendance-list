import { renderToStaticMarkup } from 'react-dom/server';
import { SignIn } from '../SignIn';

const getInputTag = (html: string, id: string) =>
  html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? '';

describe('SignIn', () => {
  const html = renderToStaticMarkup(
    <SignIn
      form={{ email: '', password: '' }}
      resetForm={{ email: '' }}
      isLoading={false}
      handleChange={() => {}}
      handleChangeResetForm={() => {}}
      handleSignIn={async () => {}}
      handleResetPassword={async () => {}}
      modalRef={{ current: null }}
      passwordResetIsShown={false}
      handleTogglePasswordReset={() => {}}
      handleKeydown={() => {}}
    />,
  );

  it('メール欄はパスワードマネージャーにユーザー名として認識され、スペルチェックされない', () => {
    const input = getInputTag(html, 'email');
    expect(input).toMatch(/autocomplete="username"/i);
    expect(input).toMatch(/spellcheck="false"/i);
  });
  it('パスワード欄はブラウザに保存済みのパスワードとして扱われる', () => {
    expect(getInputTag(html, 'password')).toMatch(/autocomplete="current-password"/i);
  });
});
