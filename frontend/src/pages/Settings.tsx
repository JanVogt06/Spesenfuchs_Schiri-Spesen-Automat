import {AppShell} from '@/components/layout/AppShell';
import {DFBCredentialsForm} from '@/components/auth/DFBCredentialsForm';
import {ChangePasswordForm} from '@/components/auth/ChangePasswordForm';
import {ThemeCard} from '@/components/settings/ThemeCard';
import {InstallCard} from '@/components/pwa/InstallHinweis';

export function SettingsPage() {
    return (
        <AppShell
            titel="Einstellungen"
            beschreibung="DFBnet-Zugang, Passwort, Darstellung und Installation als App."
        >
            {/* Two pairs of similar content, so that both cards of a row are equally high */}
            <div className="grid gap-4 lg:grid-cols-2">
                {/* DFB Credentials */}
                <DFBCredentialsForm/>

                {/* Change password */}
                <ChangePasswordForm/>

                {/* Theme / Dark Mode */}
                <ThemeCard/>

                {/* Installation als App */}
                <InstallCard/>
            </div>
        </AppShell>
    );
}
