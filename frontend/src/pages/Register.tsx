import {AnmeldeRahmen} from '@/components/layout/AnmeldeRahmen';
import {RegisterForm} from '@/components/auth/RegisterForm';

export function RegisterPage() {
    return (
        <AnmeldeRahmen>
            <RegisterForm/>
        </AnmeldeRahmen>
    );
}
