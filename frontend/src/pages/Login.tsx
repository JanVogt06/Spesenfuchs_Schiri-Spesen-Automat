import {AnmeldeRahmen} from '@/components/layout/AnmeldeRahmen';
import {LoginForm} from '@/components/auth/LoginForm';

export function LoginPage() {
    return (
        <AnmeldeRahmen>
            <LoginForm/>
        </AnmeldeRahmen>
    );
}
