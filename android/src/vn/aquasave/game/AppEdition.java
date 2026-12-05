package vn.aquasave.game;

import android.content.Context;

/** Each installed application has its own web origin, Android sandbox, and backup format. */
enum AppEdition {
    SAVINGS("AquaSave", "appassets.androidplatform.net", "aqua-savings"),
    STUDIO("ThuyCanh", "studio.androidplatform.net", "thuy-canh"),
    FISHASH("Fishash", "fishash.androidplatform.net", "fishash");

    final String filePrefix;
    final String host;
    final String backupFormat;
    final String entryFile;
    final String page;

    AppEdition(String filePrefix, String host, String backupFormat) {
        this.filePrefix = filePrefix;
        this.host = host;
        this.backupFormat = backupFormat;
        this.entryFile = filePrefix + ".html";
        this.page = "https://" + host + "/assets/" + entryFile;
    }

    static AppEdition of(Context context) {
        String packageName = context.getPackageName();
        if ("vn.fishash.space".equals(packageName)) return FISHASH;
        return "vn.thuycanh.aquarium".equals(packageName) ? STUDIO : SAVINGS;
    }
}
