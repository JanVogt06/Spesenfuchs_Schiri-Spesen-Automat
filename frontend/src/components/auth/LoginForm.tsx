import {useState} from 'react';
import {useNavigate, Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from '@/components/ui/card';
import {login} from '@/lib/auth';
import {Meldung} from '@/components/Meldung';

export function LoginForm() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            await login(email, password);
            navigate('/dashboard');
        } catch (err: unknown) {
            const axiosError = err as {
                message?: string;
                response?: { data?: { error?: { message?: string } } };
            };
            // Without a response the API client has already set "Keine Verbindung ..."
            const errorMessage = axiosError.response
                ? axiosError.response.data?.error?.message || 'Login fehlgeschlagen'
                : axiosError.message || 'Login fehlgeschlagen';
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="w-full">
            <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-4xl font-semibold">Anmelden</CardTitle>
                <CardDescription className="text-sm">
                    Melde dich mit deinem Spesenfuchs-Account an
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
                            placeholder="••••••••"
                            autoComplete="current-password"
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
                        {isLoading ? 'Anmelden...' : 'Anmelden'}
                    </Button>
                </form>
            </CardContent>
            <CardFooter className="flex justify-center px-4 sm:px-6">
                <p className="text-sm text-muted-foreground text-center">
                    Noch kein Account?{' '}
                    <Link to="/register" className="text-primary hover:underline">
                        Jetzt registrieren
                    </Link>
                </p>
            </CardFooter>
        </Card>
    );
}
