package vn.aquasave.game;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;
import java.util.UUID;

/** Read-only access to a single exported backup through an explicit Android share grant. */
public final class BackupProvider extends ContentProvider {
    static File resolve(Context context, Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme()) || !(context.getPackageName() + ".backups").equals(uri.getAuthority())) {
            throw new IllegalArgumentException("Invalid backup URI");
        }
        List<String> parts = uri.getPathSegments();
        if (parts.size() != 2 || !UUID.fromString(parts.get(0)).toString().equals(parts.get(0))
                || !parts.get(1).matches(AppEdition.of(context).filePrefix + "-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.json")) {
            throw new IllegalArgumentException("Invalid backup name");
        }
        return new File(new File(new File(context.getCacheDir(), "exports"), parts.get(0)), parts.get(1));
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) {
        resolve(getContext(), uri);
        return "application/json";
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        File file = resolve(getContext(), uri);
        String[] cols = projection == null
                ? new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : projection;
        MatrixCursor cursor = new MatrixCursor(cols, 1);
        MatrixCursor.RowBuilder row = cursor.newRow();
        for (String column : cols) {
            if (OpenableColumns.DISPLAY_NAME.equals(column)) row.add(file.getName());
            else if (OpenableColumns.SIZE.equals(column)) row.add(file.length());
            else row.add(null);
        }
        return cursor;
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("Read-only backup");
        return ParcelFileDescriptor.open(resolve(getContext(), uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
}
