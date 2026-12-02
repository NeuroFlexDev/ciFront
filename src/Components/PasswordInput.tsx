import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useLocale } from '@/i18n/useLocale';
import s from './passwordInput.module.css';

const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>
>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  const { t } = useLocale();
  return (
    <span className={s.field}>
      <input
        {...props}
        ref={ref}
        type={visible ? 'text' : 'password'}
        style={{ ...props.style, paddingRight: 56 }}
      />
      <button
        type='button'
        className={s.toggle}
        aria-label={t(visible ? 'Скрыть пароль' : 'Показать пароль')}
        aria-pressed={visible}
        disabled={props.disabled}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
      </button>
    </span>
  );
});
export default PasswordInput;
