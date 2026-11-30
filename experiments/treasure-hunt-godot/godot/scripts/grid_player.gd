extends CharacterBody2D

signal entered_encounter_tile

@export var map_layer: TileMapLayer
@export_range(1.0, 10.0, 0.5) var cells_per_second := 4.0

var _moving := false
var _target_position := Vector2.ZERO


func _ready() -> void:
	_target_position = global_position


func _physics_process(delta: float) -> void:
	if _moving:
		global_position = global_position.move_toward(
			_target_position, map_layer.tile_set.tile_size.x * cells_per_second * delta
		)
		if global_position.is_equal_approx(_target_position):
			global_position = _target_position
			_moving = false
			_check_encounter()
		return

	var direction := Vector2i(
		int(Input.is_action_just_pressed("ui_right")) - int(Input.is_action_just_pressed("ui_left")),
		int(Input.is_action_just_pressed("ui_down")) - int(Input.is_action_just_pressed("ui_up"))
	)
	if direction == Vector2i.ZERO:
		return
	if direction.x != 0 and direction.y != 0:
		return

	var current_cell := map_layer.local_to_map(map_layer.to_local(global_position))
	var next_cell := current_cell + direction
	var tile_data := map_layer.get_cell_tile_data(next_cell)
	if tile_data == null or not bool(tile_data.get_custom_data("walkable")):
		return

	_target_position = map_layer.to_global(map_layer.map_to_local(next_cell))
	_moving = true


func _check_encounter() -> void:
	var cell := map_layer.local_to_map(map_layer.to_local(global_position))
	var tile_data := map_layer.get_cell_tile_data(cell)
	if tile_data != null and bool(tile_data.get_custom_data("encounter")):
		entered_encounter_tile.emit()
