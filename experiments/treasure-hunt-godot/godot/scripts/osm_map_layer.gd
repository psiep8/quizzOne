extends TileMapLayer

@export_file("*.json") var map_json_path := "res://generated/palata_grid.json"
@export var atlas_source_id := 0
@export var atlas_coords: Dictionary = {
	".": Vector2i(4, 0),
	"R": Vector2i(0, 0),
	"B": Vector2i(1, 0),
	"G": Vector2i(2, 0),
	"W": Vector2i(3, 0),
}


func _ready() -> void:
	load_grid()


func load_grid() -> void:
	if not FileAccess.file_exists(map_json_path):
		push_error("File mappa non trovato: %s" % map_json_path)
		return

	var file := FileAccess.open(map_json_path, FileAccess.READ)
	if file == null:
		push_error("Impossibile leggere la mappa: %s" % map_json_path)
		return

	var payload: Variant = JSON.parse_string(file.get_as_text())
	if not payload is Dictionary:
		push_error("Il JSON della mappa deve contenere un oggetto.")
		return

	var rows: Variant = payload.get("grid")
	var width: int = int(payload.get("grid_width", 0))
	var height: int = int(payload.get("grid_height", 0))
	if not rows is Array or width <= 0 or height <= 0 or rows.size() != height:
		push_error("Dimensioni o righe della griglia non valide.")
		return

	for row_index in range(height):
		if not rows[row_index] is String or rows[row_index].length() != width:
			push_error("Riga %d non valida: attesi %d tile." % [row_index, width])
			return
		for column in range(width):
			var code: String = rows[row_index].substr(column, 1)
			if not atlas_coords.has(code):
				push_error("Tile '%s' non configurato in atlas_coords." % code)
				return

	clear()
	for row_index in range(height):
		var row: String = rows[row_index]
		for column in range(width):
			var code: String = row.substr(column, 1)
			var atlas_cell: Vector2i = atlas_coords[code]
			set_cell(Vector2i(column, row_index), atlas_source_id, atlas_cell)
