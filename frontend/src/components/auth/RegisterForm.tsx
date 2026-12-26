import {useState} from 'react';
import {useNavigate, Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from '@/components/ui/card';
import {register} from '@/lib/auth';
import {Meldung} from '@/components/Meldung';

export function RegisterForm() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('Passwörter stimmen nicht überein');
            return;
        }

        if (password.length < 8) {
            setError('Passwort muss mindestens 8 Zeichen lang sein');
            return;
        }

        setIsLoading(true);

        try {
            await register(email, password);
            navigate('/dashboard');
        } catch (err: unknown) {
            const axiosError = err as { response?: { data?: { error?: { message?: string } } } };
            const errorMessage = axiosError.response?.data?.error?.message || 'Registrierung fehlgeschlagen';
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="w-full">
            <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-4xl font-semibold">Registrieren</CardTitle>
                <CardDescription className="text-sm">
                    Erstelle einen neuen Spesenfuchs-Account
                </CardDescription>
            </CardHeader>
            <CardContent className="px-4 sm:px-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="email">E-Mail</Label>
                        <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="deine@email.de"
                            autoComplete="email"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="password">Passwort</Label>
                        <Input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="Mindestens 8 Zeichen"
                            autoComplete="new-password"
                        />
                        <p className="text-xs text-muted-foreground">
                            Das Passwort muss mindestens 8 Zeichen lang sein
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Passwort bestätigen</Label>
                        <Input
                            id="confirmPassword"
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                            placeholder="Passwort wiederholen"
                            autoComplete="new-password"
                        />
                    </div>

                    {error && (
                        <Meldung art="fehler">{error}</Meldung>
                    )}

                    <Button
                        type="submit"
                        className="w-full "
                        disabled={isLoading}
                    >
                        {isLoading ? 'Registrieren...' : 'Registrieren'}
                    </Button>
                </form>
            </CardContent>
            <CardFooter className="flex justify-center px-4 sm:px-6">
                <p className="text-sm text-muted-foreground text-center">
                    Bereits ein Account?{' '}
                    <Link to="/login" className="text-primary hover:underline">
                        Zum Login
                    </Link>
                </p>
            </CardFooter>
        </Card>
    );
}
