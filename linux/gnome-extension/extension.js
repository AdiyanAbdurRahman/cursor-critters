// Wayland tells an app about the pointer only while it is over that app's windows. This answers the
// app's question "where is the pointer?" over a private socket, once per frame it draws.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const SHORTCUT = '<Control><Alt>c';
const BUTTONS = Clutter.ModifierType.BUTTON1_MASK | Clutter.ModifierType.BUTTON3_MASK;
const KINDS = ['Cat', 'Duck', 'Chicken'];

export default class CursorCritters extends Extension {
    enable() {
        this._path = GLib.build_filenamev([GLib.get_user_runtime_dir(), 'cursor-critters-shell.sock']);
        GLib.unlink(this._path); // left over from a crash
        this._service = new Gio.SocketService();
        this._service.add_address(Gio.UnixSocketAddress.new(this._path), Gio.SocketType.STREAM, Gio.SocketProtocol.DEFAULT, null);
        this._service.connect('incoming', (_service, connection) => {
            this._welcome(connection);
            return true;
        });
    }

    disable() {
        this._disconnect();
        this._service.stop();
        this._service.close();
        this._service = null;
        GLib.unlink(this._path);
    }

    // The app calls when it starts, and there is only one of it.
    _welcome(connection) {
        this._disconnect();
        this._connection = connection;
        this._cancellable = new Gio.Cancellable();
        this._addButton();
        this._addShortcut();
        this._read(new Gio.DataInputStream({base_stream: connection.get_input_stream()}), this._cancellable);
    }

    _disconnect() {
        this._cancellable?.cancel();
        this._cancellable = null;
        this._connection?.close(null);
        this._connection = null;
        this._button?.destroy();
        this._button = null;
        if (this._shortcut) {
            global.display.disconnect(this._shortcutSignal);
            global.display.ungrab_accelerator(this._shortcut);
            this._shortcut = null;
        }
    }

    _read(lines, cancellable) {
        lines.read_line_async(GLib.PRIORITY_DEFAULT, cancellable, (stream, result) => {
            let line = null;
            try {
                [line] = stream.read_line_finish_utf8(result);
            } catch {
                // Cancelled or lost: the same as the app closing.
            }
            if (cancellable.is_cancelled())
                return;
            if (line === null) {
                this._disconnect();
                return;
            }
            if (line === '?')
                this._answer();
            else if (line.startsWith('state '))
                this._showState(line.split(' '));
            this._read(lines, cancellable);
        });
    }

    _send(line) {
        try {
            this._connection.get_output_stream().write_all(`${line}\n`, null);
        } catch {
            this._disconnect();
        }
    }

    _answer() {
        const [x, y, state] = global.get_pointer();
        this._send(`pointer ${x} ${y} ${state & BUTTONS ? 1 : 0} ${global.screen_width}`);
    }

    _addButton() {
        this._shown = true;
        const button = this._button = new PanelMenu.Button(0.5, 'Cursor Critters');
        button.add_child(new St.Icon({gicon: Gio.icon_new_for_string(`${this.path}/critter-symbolic.svg`), style_class: 'system-status-icon'}));
        button.menu.addAction('Open studio', () => this._send('studio'));
        this._visible = new PopupMenu.PopupSwitchMenuItem('Show on desktop', true);
        // Setting the switch from the app's own news also emits this.
        this._visible.connect('toggled', (_item, on) => {
            if (on !== this._shown)
                this._send('toggle');
        });
        button.menu.addMenuItem(this._visible);
        button.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._kinds = KINDS.map(kind => button.menu.addAction(kind, () => this._send(`choose ${kind}`)));
        button.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        button.menu.addAction('Quit', () => this._send('quit'));
        Main.panel.addToStatusArea(this.uuid, button);
    }

    _showState([, visible, kind]) {
        this._shown = visible === '1';
        this._visible.setToggleState(this._shown);
        this._kinds.forEach((item, i) => item.setOrnament(KINDS[i] === kind ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE));
    }

    _addShortcut() {
        const action = global.display.grab_accelerator(SHORTCUT, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT);
        if (action === Meta.KeyBindingAction.NONE)
            return;
        this._shortcut = action;
        Main.wm.allowKeybinding(Meta.external_binding_name_for_action(action), Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
        this._shortcutSignal = global.display.connect('accelerator-activated', (_display, activated) => {
            if (activated === action)
                this._send('toggle');
        });
    }
}
