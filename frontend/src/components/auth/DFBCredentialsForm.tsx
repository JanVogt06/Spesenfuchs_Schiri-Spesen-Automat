import {useState, useEffect, useRef} from 'react';
import {useLocation} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {Meldung} from '@/components/Meldung';
import {api} from '@/lib/api';
import {meldeDfbStatusGeaendert} from '@/lib/auth';
import {cn} from '@/lib/utils';
import {DFB_ZUGANG_ANKER} from '@/components/layout/DfbLoginHinweis';

export function DFBCredentialsForm() {
    const [dfbUsername, setDfbUsername] = useState('');
    const [dfbPassword, setDfbPassword] = useState('');
    const [hasCredentials, setHasCredentials] = useState(false);
    const [abgelehnt, setAbgelehnt] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // On load, check whether credentials are already stored
    useEffect(() => {
        const checkCredentials = async () => {
            try {
                const response = await api.get('/api/auth/dfb-credentials/status');
                setHasCredentials(response.data.has_credentials);
                setAbgelehnt(!!response.data.abgelehnt_seit);
            } catch (err) {
                console.error('Fehler beim Laden des Credential-Status:', err);
            }
        };
        checkCredentials();
    }, []);

    // Coming from the notice at the top: straight to the card and into the first field
    const location = useLocation();
    const karteRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (location.hash !== `#${DFB_ZUGANG_ANKER}`) return;
        karteRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
        karteRef.current?.querySelector('input')?.focus({preventScroll: true});
    }, [location.hash]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setIsLoading(true);

        try {
            await api.post('/api/auth/dfb-credentials', {
                dfb_username: dfbUsername,
                dfb_password: dfbPassword,
            });

            setSuccess(abgelehnt
                ? 'Gespeichert. Ob DFBnet sie annimmt, zeigt der nächste Abruf – heute Nacht oder sofort über „Aktualisieren“ oben.'
                : 'DFB-Credentials erfolgreich gespeichert!');
            setHasCredentials(true);
            setAbgelehnt(false);
            setDfbUsername('');
            setDfbPassword('');
            meldeDfbStatusGeaendert();
        } catch (err: unknown) {
            const detail = (err as {response?: {data?: {error?: {message?: string}}}})
                ?.response?.data?.error?.message;
            setError(detail || 'Fehler beim Speichern');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card
            id={DFB_ZUGANG_ANKER}
            ref={karteRef}
            className={cn('w-full scroll-mt-24 gap-4 py-4 sm:py-5', abgelehnt && 'ring-2 ring-destructive')}
        >
            <CardHeader className="px-4 sm:px-5">
                <CardTitle>DFB-Zugangsdaten</CardTitle>
                <CardDescription className="text-sm">
                    Speichere deine DFBnet-Zugangsdaten für den automatischen Abruf
                </CardDescription>
            </CardHeader>
            <CardContent className="px-4 sm:px-5">
                {hasCredentials && abgelehnt && (
                    <Meldung art="fehler" className="mb-4">
                            DFBnet lehnt die gespeicherten Zugangsdaten ab. Trag hier dein aktuelles
                            DFBnet-Passwort ein.
                        </Meldung>
                )}

                {hasCredentials && !abgelehnt && (
                    <Meldung art="erfolg" className="mb-4">DFB-Credentials sind gespeichert</Meldung>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="dfbUsername">DFB-Benutzername</Label>
                        <Input
                            id="dfbUsername"
                            type="text"
                            value={dfbUsername}
                            onChange={(e) => setDfbUsername(e.target.value)}
                            required
                            placeholder="Dein DFBnet-Benutzername"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="dfbPassword">DFB-Passwort</Label>
                        <Input
                            id="dfbPassword"
                            type="password"
                            value={dfbPassword}
                            onChange={(e) => setDfbPassword(e.target.value)}
                            required
                            placeholder="••••••••"
                        />
                    </div>

                    {error && (
                        <div className="text-sm break-words text-destructive">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="text-sm break-words text-success">
                            {success}
                        </div>
                    )}

                    <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Speichern...' : hasCredentials ? 'Aktualisieren' : 'Speichern'}
                    </Button>

                    <p className="text-xs text-muted-foreground break-words">
                        Deine Zugangsdaten werden verschlüsselt gespeichert.
                    </p>
                </form>
            </CardContent>
        </Card>
    );
}
