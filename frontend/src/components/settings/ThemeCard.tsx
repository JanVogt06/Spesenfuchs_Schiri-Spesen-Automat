import {Abschnitt} from '@/components/Abschnitt';
import {Auswahl} from '@/components/Auswahl';
import {useTheme} from '@/components/ThemeProvider';

export function ThemeCard() {
    const {theme, setTheme} = useTheme();

    return (
        <Abschnitt titel="Erscheinungsbild">
            <Auswahl
                label="Farbschema"
                eintraege={[
                    {wert: 'light', label: 'Hell'},
                    {wert: 'dark', label: 'Dunkel'},
                    {wert: 'system', label: 'System'},
                ]}
                gewaehlt={theme}
                onWaehlen={setTheme}
            />
            <p className="mt-3 text-sm text-muted-foreground">
                „System“ richtet sich nach der Einstellung deines Geräts.
            </p>
        </Abschnitt>
    );
}
