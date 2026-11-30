import { renderToStaticMarkup } from 'react-dom/server';
import { SignUp } from '../SignUp';

const getInputTag = (html: string, id: string) =>
  html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? '';

describe('SignUp', () => {
  const html = renderToStaticMarkup(
    <SignUp
      form={{ email: '', password: '' }}
      isLoading={false}
      handleChange={() => {}}
      handleSignUp={async () => {}}
    />,
  );

  it('メール欄はパスワードマネージャーにユーザー名として認識され、スペルチェックされない', () => {
    const input = getInputTag(html, 'email');
    expect(input).toMatch(/autocomplete="username"/i);
    expect(input).toMatch(/spellcheck="false"/i);
  });
  it('パスワード欄はブラウザに新しいパスワードとして扱われ、強いパスワードの提案を受けられる', () => {
    expect(getInputTag(html, 'password')).toMatch(/autocomplete="new-password"/i);
  });
});
