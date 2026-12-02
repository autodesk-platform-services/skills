using System.Collections.Generic;
using System.Windows.Forms;

namespace RoomRenamer
{
    public class PrefixForm : Form
    {
        private readonly TextBox _prefix = new TextBox { Text = "RM", Dock = DockStyle.Top };
        private readonly ComboBox _level = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Top };

        public string Prefix => _prefix.Text;
        public string LevelName => _level.SelectedItem as string;

        public PrefixForm(IEnumerable<string> levels)
        {
            Text = "Rename rooms";
            foreach (var l in levels) _level.Items.Add(l);
            if (_level.Items.Count > 0) _level.SelectedIndex = 0;
            var ok = new Button { Text = "OK", DialogResult = DialogResult.OK, Dock = DockStyle.Bottom };
            Controls.Add(ok);
            Controls.Add(_level);
            Controls.Add(_prefix);
            AcceptButton = ok;
        }
    }
}
