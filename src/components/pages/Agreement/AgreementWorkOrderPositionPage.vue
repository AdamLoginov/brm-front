<!-- --------- новый код chat: работы и расход материалов по позициям месячной книги -->
<template>
    <div class="position-page">
        <header class="d-flex flex-wrap align-items-center gap-2 mb-3">
            <h2 class="fs-5 mb-0">Работы</h2> <!-- новый код chat -->
            <span v-if="book" class="ms-auto">{{ monthLabel }}</span>
            <button v-if="book" type="button" class="btn btn-outline-primary btn-sm" :disabled="statementExporting||loading" @click="exportStatement(true)">Скачать архив ведомостей</button> <!-- новый код chat -->
            <button v-if="book" type="button" class="btn btn-outline-primary btn-sm" :disabled="statementExporting||loading||!canExportStatement" @click="exportStatement">{{ statementExporting?'Выгрузка…':String(positionID).startsWith('block:')?'Выгрузить работы без позиции в шаблон':'Выгрузить выбранную позицию в шаблон' }}</button> <!-- новый код chat -->
            <button v-if="book" type="button" class="btn btn-outline-success btn-sm" :disabled="exporting||loading" @click="openExcelDialog">Выгрузить все позиции в Excel</button>
        </header>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-link btn-sm" @click="load">Повторить</button></div>
        <div v-if="loading" class="p-3 text-secondary">Загрузка…</div>
        <template v-else-if="book">
            <!-- новый код chat: период просмотра внутри месяца книги -->
            <div class="d-flex align-items-center flex-wrap gap-2 my-3 small">
                <strong>Период работ</strong>
                <label class="d-flex align-items-center gap-1">С <input v-model="dateFrom" type="date" class="form-control form-control-sm" :min="monthStart" :max="dateTo || monthEnd"></label>
                <label class="d-flex align-items-center gap-1">По <input v-model="dateTo" type="date" class="form-control form-control-sm" :min="dateFrom || monthStart" :max="monthEnd"></label>
                <button class="btn btn-outline-secondary btn-sm" :disabled="!dateFrom && !dateTo" @click="resetDates">Весь месяц</button>
                <span v-if="invalidDates" class="text-danger" role="alert">Укажите даты в пределах месяца книги: начало должно быть не позже окончания.</span>
            </div>
            <nav v-if="positions.length" class="position-pagination my-3" aria-label="Позиции книги по блокам">
                <div v-for="group in positionGroups" :key="group.id" class="mb-2">
                    <div class="fw-semibold mb-1">{{ group.name }} <span class="text-secondary fw-normal">· {{ group.shop }}</span></div>
                    <div class="d-flex flex-wrap gap-1">
                        <button v-for="position in group.positions" :key="position.ID" type="button" class="btn btn-sm position-relative" :class="positionID===position.ID?'btn-primary':'btn-outline-success'" :aria-pressed="positionID===position.ID" :title="position.name" @click="positionID=position.ID">{{ position.number }}
                        <span class="book-dots">
                            <span v-for="dot in bookIndicators.get(position.ID)" :key="dot.kind" :class="dot.kind"
                                v-book-tooltip="dot.title" title="">
                                <span class="visually-hidden">{{ dot.title }}</span>
                            </span>
                        </span>
                    </button>
                    </div>
                </div>
                <!-- новый код chat: отдельная кнопка цеха для работ без блока и позиции -->
                <div v-if="workshopPositions.length" class="d-flex flex-wrap gap-1" role="group" aria-label="Работы без блока по цехам">
                    <button v-for="shop in workshopPositions" :key="shop.ID" type="button" class="btn btn-sm position-relative" :class="positionID===shop.ID?'btn-primary':'btn-outline-success'" :aria-pressed="positionID===shop.ID" @click="positionID=shop.ID">{{ shop.name }}
                        <span class="book-dots">
                            <span v-for="dot in bookIndicators.get(shop.ID)" :key="dot.kind" :class="dot.kind"
                                v-book-tooltip="dot.title" title="">
                                <span class="visually-hidden">{{ dot.title }}</span>
                            </span>
                        </span>
                    </button>
                </div>
            </nav>
            <p v-if="!positionID" class="border rounded-3 bg-white p-3">За выбранный период работ нет.</p>
            <template v-else>
                <div class="d-flex flex-wrap gap-3 border rounded-3 bg-white p-3 mb-3">
                    <strong>{{ selectionTitle }}</strong> <!-- новый код chat -->
                    <span class="ms-auto">Общих работ: {{ reports.length }} · Записей книги: {{ rows.length }}</span>
                    <span>Всего человеко-часов: <strong :class="{'text-danger':groupedRows.some(group=>!group.accounted && group.missingHours)}">{{ quantityDisplay(totalHours,2) }}</strong></span> <!-- новый код chat -->
                </div>
                <!-- новый код chat: для документов используем только распределённые записи -->
                <h3 class="fs-6">Работы для ведомостей</h3>
                <div ref="dragBadge" class="drag-badge" aria-hidden="true">
                    <i class="bi bi-grip-vertical"></i> Выбрано записей: {{ chosen.length }}
                </div>
                <span class="visually-hidden" role="status">{{ received ? 'Добавлено записей: '+received.count+' — '+received.name : '' }}</span>
                <div class="border rounded-3 overflow-hidden bg-white mb-3">
                    <div class="table-responsive"><table class="table table-sm align-middle mb-0">
                        <!-- новый код chat: суммарные работы и материалы в одной строке -->
                        <thead class="table-light"><tr><th class="text-center">№</th><th>Наименование работы</th><th class="text-center">Кол-во записей</th><th class="text-end">Объём</th><th>Ед.</th><th class="text-end">Чел.-ч</th><th>Материалы</th></tr></thead>
                        <tbody><tr v-for="(group,index) in reports" :key="group.key" class="report-target"
                            :class="{'drop-ready':dragging,'drop-active':dropKey===group.key,'receiving':pendingKey===group.key,'received':received?.key===group.key}"
                            @dragover="dragOver($event,group)" @dragleave="leaveTarget" @drop.prevent="dropRows(group)">
                            <td class="text-center">{{ index+1 }}</td>
                            <td class="work-name">
                                <div class="d-flex align-items-center gap-2">
                                    <button type="button" class="work-link flex-grow-1" :disabled="savingLabel" @click="selectedGroup=group">{{ group.name }}</button>
                                    <span class="target-action">
                                        <span v-if="pendingKey===group.key" class="spinner-border spinner-border-sm text-primary" role="status" aria-label="Сохранение"></span>
                                        <button v-else-if="chosen.length" type="button" class="attach-button"
                                            :disabled="savingLabel" :aria-label="'Добавить выбранные записи в '+group.name"
                                            title="Добавить выбранные записи" @click="attachRows(group)">
                                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                                <path :d="dropKey===group.key ? 'M7 2v10 M3 8l4 4 4-4' : 'M7 2v10 M2 7h10'" />
                                            </svg>
                                        </button>
                                        <i v-else-if="received?.key===group.key" class="bi bi-check-circle-fill text-success"></i>
                                    </span>
                                </div>
                            </td>
                            <td class="text-center position-relative">{{ group.rows.length }}
                                <span v-if="received?.key===group.key" class="added-count">+{{ received.count }}</span>
                            </td>
                            <td class="text-end" :class="{'text-danger':group.missingQuantity}" :title="group.missingQuantity?'Есть незаполненные объёмы, приняты за 0':''">{{ quantityDisplay(group.quantity,3) }}</td><td>{{ unitName(group.unitID) }}</td>
                            <td class="text-end" :class="{'text-danger':group.missingHours}" :title="group.missingHours?'Есть незаполненные часы, приняты за 0':''">{{ quantityDisplay(group.hours,2) }}</td>
                            <td class="materials-cell"><div v-for="item in group.materials" :key="item.id">{{ materialName(item.id) }} — <strong>{{ quantityDisplay(item.quantity) }} {{ materialUnit(item.id) }}</strong></div><span v-if="!group.materials.length">—</span></td>
                        </tr><tr v-if="!reports.length"><td colspan="7" class="text-center text-secondary py-4">Выберите записи книги ниже и задайте общее наименование.</td></tr></tbody>
                    </table></div>
                </div>
                <div class="d-flex align-items-center gap-2 flex-wrap mb-2">
                    <h3 class="fs-6 mb-0">Книга наряд-заданий</h3>
                    <span class="text-secondary">Нераспределённых записей: {{ available.length }}</span>
                </div>
                <WorkOrderDialog v-if="draft" class="position-dialog" :title="selectedGroup?'Изменить наименование работы':'Создать работу'" :busy="savingLabel||taskBusy" @close="closeLabel">
                    <section class="work-section border rounded-3 mb-3">
                        <h3 class="work-caption"><i class="bi bi-pencil-square text-primary"></i>Данные работы</h3>
                        <div class="px-3 pt-3 pb-2">
                            <div class="form-label w-100">Перечень работ
                                <WorkLabelFilters v-slot="{items}" :labels="labels" hide-filters>
                                    <MultiSelect v-model="labelSelection" class="label-picker" plain-selection :multiple="false"
                                        :options="labelOptions(items)" value-key="ID" label-key="title"
                                        search-placeholder="Поиск по позиции, блоку, цеху, названию или единице" />
                                    <WorkLabelSuggestions v-if="!selectedLabel" :items="items" :rows="labelRows"
                                        :period="book.year*100+book.month" :location="positionID" :unit-name="unitName"
                                        @pick="labelSelection=[$event]" />
                                </WorkLabelFilters>
                            </div>
                            <label class="form-label w-100">Наименование<input v-model.trim="draft.Name" :disabled="!!selectedLabel" class="form-control form-control-sm"></label>
                            <div class="row gx-2 align-items-end">
                                <label class="form-label col-5 col-sm-4">Единица измерения<select v-model="draft.UnitID" :disabled="!!selectedLabel" class="form-select form-select-sm"><option :value="0">—</option><option v-for="u in refs.units" :key="u.ID" :value="u.ID">{{ u.name }}</option></select></label>
                                <label class="form-label col-7 col-sm-8">Объём выбранных записей<input v-model="volume" type="number" step="0.001" min="0" class="form-control form-control-sm" :placeholder="bookVolume?'Сумма по книге':'—'"></label>
                                <small v-if="mixed && !manualVolume" class="text-secondary mb-2">В сумму входят только объёмы с выбранной единицей измерения.</small>
                            </div>
                        </div>
                    </section>
                    <section class="work-section border rounded-3">
                        <h3 class="work-caption"><i class="bi bi-list-check text-primary"></i>Выбранные записи книги
                            <span class="badge rounded-pill bg-primary-subtle text-primary">{{ labelRows.length }}</span>
                        </h3>
                        <ul class="list-unstyled mb-0 px-3">
                            <li v-for="r in labelRows" :key="r.task.ID" class="source-entry">
                                <span class="text-secondary">{{ dateLabel(r.date) }}</span>
                                <span class="source-title">{{ r.task.name }}</span>
                                <span class="text-end fw-semibold">{{ workQuantity(r.task) ? quantityDisplay(workQuantity(r.task),3) + (r.task.unit_id ? ' '+unitName(r.task.unit_id) : '') : '—' }}</span>
                            </li>
                        </ul>
                    </section>
                    <p v-if="labelError" class="text-danger">{{ labelError }}</p>
                    <template #footer>
                        <button v-if="selectedGroup" class="btn btn-outline-secondary btn-sm" :disabled="taskBusy" @click="closeLabel">Отмена</button>
                        <button class="btn btn-primary btn-sm" :disabled="savingLabel || taskBusy || !draft.Name.trim()" @click="assignLabel">Сохранить</button>
                    </template>
                </WorkOrderDialog>
                <div class="border rounded-3 overflow-hidden bg-white mb-3">
                    <div class="selection-panel" :class="{'is-open':chosen.length}" :inert="!chosen.length">
                        <div class="overflow-hidden">
                            <div class="d-flex align-items-center gap-2 px-3 py-1 bg-primary bg-opacity-10 text-primary-emphasis border-bottom border-primary-subtle" role="status">
                                <i class="bi bi-check2-square" aria-hidden="true"></i>
                                <span>Выбрано записей: <strong>{{ chosen.length }}</strong></span>
                                <small v-if="reports.length" class="d-none d-md-inline">{{ savingLabel?'Сохраняем…':dragging?'Отпустите записи на нужной работе':'Перетащите строки на работу выше или нажмите «+»' }}</small>
                                <button type="button" class="btn btn-sm btn-outline-primary ms-auto" :disabled="savingLabel" @click="startLabel" title="Создать работу (Ctrl+Enter)" aria-keyshortcuts="Control+Enter">
                                    <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Создать работу
                                </button>
                                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="savingLabel" @click="picked=[]">Отменить</button>
                            </div>
                        </div>
                    </div>
                    <div v-if="labelError && !draft && !selectedGroup" class="alert alert-danger m-2 py-2" role="alert">{{ labelError }}</div>
                    <div class="table-responsive book-entries" :class="{'moving':dragging || pendingKey}"><table class="table table-sm align-middle mb-0">
                        <!-- В книге каждая запись смены занимает отдельную строку. -->
                        <thead class="table-light"><tr><th class="text-center">№</th><th>Дата</th><th class="text-center">Смена</th><th>Наименование работы</th><th class="text-end">Объём</th><th>Ед.</th><th class="text-end">Чел.-ч</th><th>Материалы</th></tr></thead>
                        <tbody><tr v-for="(group,index) in unassigned" :key="group.key"
                            @click.capture="toggleBookRow($event,group)"
                            :class="{'accounted-row':group.accounted,'selected-work':isPicked(group)}"
                            :draggable="isPicked(group) && !savingLabel" @dragstart="startDrag($event,group)" @dragend="endDrag">
                            <td class="text-center">
                                <span class="book-row-number">
                                    <input v-if="!group.accounted" v-model="picked" :disabled="savingLabel" :value="group.rows[0].task.ID" class="form-check-input m-0" type="checkbox" :aria-label="group.name">
                                    <span>{{ index+1 }}</span>
                                </span>
                            </td>
                            <td class="text-nowrap">{{ dateLabel(group.rows[0].date) }}</td>
                            <td class="text-center">{{ group.rows[0].shift.number }}</td>
                            <td class="work-name"><button type="button" class="work-link" @click="openBookEditor(group)">{{ group.name }}</button></td>
                            <td class="text-end" :class="{'text-danger':group.missingQuantity}" :title="group.missingQuantity?'Есть незаполненные объёмы, приняты за 0':''">{{ quantityDisplay(group.quantity,3) }}</td><td>{{ unitName(group.unitID) }}</td>
                            <td class="text-end" :class="{'text-danger':group.missingHours}" :title="group.missingHours?'Есть незаполненные часы, приняты за 0':''">{{ quantityDisplay(group.hours,2) }}</td>
                            <td class="materials-cell"><div v-for="item in group.materials" :key="item.id">{{ materialName(item.id) }} — <strong>{{ quantityDisplay(item.quantity) }} {{ materialUnit(item.id) }}</strong></div><span v-if="!group.materials.length">—</span></td>
                        </tr><tr v-if="!unassigned.length"><td colspan="8" class="text-center text-secondary py-4">Все записи распределены.</td></tr></tbody>
                    </table></div>
                </div>
                <section class="border rounded-3 overflow-hidden bg-white">
                    <h3 class="fs-6 p-3 mb-0 border-bottom">Итого использовано материалов</h3>
                    <div v-if="materialTotals.length" class="table-responsive"><table class="table table-sm mb-0"><thead class="table-light"><tr><th>Материал</th><th class="text-end">Количество</th><th>Ед.</th></tr></thead><tbody><tr v-for="item in materialTotals" :key="item.id"><td>{{ materialName(item.id) }}</td><td class="text-end">{{ quantityDisplay(item.quantity) }}</td><td>{{ materialUnit(item.id) }}</td></tr></tbody></table></div>
                    <p v-else class="text-secondary p-3 mb-0">Материалы не указаны.</p>
                </section>
            </template>
        </template>
        <!-- новый код chat: режимы выгрузки всех позиций -->
        <WorkOrderDialog v-if="excelDialog && book" class="position-dialog" compact icon="bi-file-earmark-spreadsheet"
            title="Выгрузка работ по позициям" :subtitle="monthLabel" :busy="exporting" @close="excelDialog=false">
            <form id="position-export-form" class="position-export" @submit.prevent="exportExcel">
                <fieldset :disabled="exporting">
                    <legend class="export-label">Режим выгрузки</legend>
                    <div class="export-modes">
                        <input id="export-month" v-model="exportMode" class="btn-check" name="position-export-mode" type="radio" value="month">
                        <label for="export-month">Весь месяц</label>
                        <input id="export-periods" v-model="exportMode" class="btn-check" name="position-export-mode" type="radio" value="periods">
                        <label for="export-periods">Сравнить два периода</label>
                        <input id="export-selected" v-model="exportMode" class="btn-check" name="position-export-mode" type="radio" value="selected">
                        <label for="export-selected" class="export-selected">Выгрузить выбранный период</label>
                    </div>
                </fieldset>
                <p v-if="exportMode==='selected' && !periodError" class="mt-3 mb-0 text-center">
                    С {{ dateLabel(selectedPeriod.from) }} по {{ dateLabel(selectedPeriod.to) }} включительно
                </p>
                <template v-if="exportMode==='periods'">
                    <!-- новый код chat: фиксируем края месяца и связываем внутренние даты -->
                    <fieldset :disabled="exporting" class="export-period">
                        <legend class="export-label">Период 1</legend>
                        <div class="row g-2">
                            <label class="col-12 col-sm-6">С даты<input :value="monthStart" type="date" disabled class="form-control form-control-sm mt-1"></label>
                            <label class="col-12 col-sm-6">По дату включительно<input v-model="firstPeriodEnd" type="date" required :min="monthStart" :max="shiftDate(monthEnd,-1)" class="form-control form-control-sm mt-1"></label>
                        </div>
                    </fieldset>
                    <fieldset :disabled="exporting" class="export-period">
                        <legend class="export-label">Период 2</legend>
                        <div class="row g-2">
                            <label class="col-12 col-sm-6">С даты<input v-model="secondPeriodStart" type="date" required :min="shiftDate(monthStart,1)" :max="monthEnd" class="form-control form-control-sm mt-1"></label>
                            <label class="col-12 col-sm-6">По дату включительно<input :value="monthEnd" type="date" disabled class="form-control form-control-sm mt-1"></label>
                        </div>
                    </fieldset>
                </template>
                <div v-if="periodError || excelError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ periodError || excelError }}</div>
            </form>
            <template #footer>
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="exporting" @click="excelDialog=false">Отмена</button>
                <button type="submit" form="position-export-form" class="btn btn-primary btn-sm" :disabled="exporting || !!periodError">
                    <span v-if="exporting" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                    <i v-else class="bi bi-download me-1" aria-hidden="true"></i>{{ exporting ? 'Выгрузка…' : 'Скачать Excel' }}
                </button>
            </template>
        </WorkOrderDialog>
        <!-- новый код chat: расшифровка суммы с исходными датами и сменами -->
        <WorkOrderDialog v-if="selectedGroup && !draft" class="position-dialog" :wide="!!selectedGroup.assigned" :headerless="!selectedGroup.assigned"
            :title="selectedGroup.assigned ? selectedGroup.name : 'Изменить работу'"
            :subtitle="selectedGroup.assigned ? selectionTitle+' · '+monthLabel : ''"
            icon="bi-layers" :busy="taskBusy" @close="closeTaskDialog">
            <div v-if="taskError" class="alert alert-danger py-2">{{ taskError }}</div> <!-- новый код chat -->
            <!-- новый код chat: редактор над исходными записями и контекст выбранной строки -->
            <section v-if="editingRow" ref="editPanel" tabindex="-1" class="work-edit-panel" :class="selectedGroup.assigned ? 'mb-3' : 'border-0'">
                <header class="editor-heading d-flex align-items-start gap-3 rounded-top border-bottom">
                    <i class="bi bi-journal-text editor-icon d-none d-sm-grid" aria-hidden="true"></i>
                    <div class="flex-grow-1">
                        <RouterLink class="editor-link" :to="bookTaskLink(editingRow)" title="Открыть запись в книге наряд-заданий">
                            {{ editingRow.task.name }} <i class="bi bi-arrow-up-right small" aria-hidden="true"></i>
                        </RouterLink>
                        <div class="d-flex flex-wrap gap-2 mt-1 text-secondary align-items-center">
                            <span><i class="bi bi-calendar3 me-1"></i>{{ dateLabel(editingRow.date) }}</span>
                            <span class="border-start ps-2">Смена {{ editingRow.shift.number }}</span>
                            <span class="border-start ps-2">{{ selectionTitle }}</span>
                        </div>
                    </div>
                    <button v-if="!selectedGroup.assigned" type="button" class="btn-close flex-shrink-0" aria-label="Закрыть" :disabled="taskBusy" @click="closeTaskDialog"></button>
                </header>
                <WorkOrderTaskEditComponent ref="taskEditor" :key="editingRow.task.ID" :agreement-id="route.params.id" :row="editingRow" :refs="refs" :materials="materials" @busy="taskBusy=$event" @cancel="finishTaskEdit" @saved="taskSaved(editingRow,$event)" />
            </section>
            <!-- новый код chat: поля применяются только к записям открытой группы -->
            <div v-if="selectedGroup.assigned && !editingRow && !groupEdit && !distributing && !materialForm" class="group-tools mb-3">
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="taskBusy||savingLabel" @click="startLabel"><i class="bi bi-pencil-square"></i>Изменить наименование</button>
                <button type="button" class="btn btn-sm btn-primary" :disabled="taskBusy" @click="startGroupEdit"><i class="bi bi-pencil"></i>Изменить группу</button>
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="taskBusy" @click="distributing=true;taskError=''"><i class="bi bi-distribute-horizontal"></i>Распределить итог</button>
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="taskBusy" @click="materialForm={id:0,total:''};taskError=''"><i class="bi bi-box-seam"></i>Распределить материал</button>
                <button type="button" class="btn btn-sm btn-outline-secondary ms-md-auto" :disabled="taskBusy" @click="markGroup"><i class="bi bi-slash-circle"></i>Не учитывать группу</button>
            </div>
            <form v-if="materialForm" class="border rounded-3 bg-light p-3 mb-2" @submit.prevent="applyMaterial">
                <fieldset :disabled="taskBusy" class="border-0 p-0">
                    <!-- новый код chat: те же поля выбора и количества, что в форме отдельной работы -->
                    <h3 class="fs-6">Распределить материал</h3>
                    <div class="material-fields align-items-start gap-2 mb-2">
                        <WorkOrderMaterialSelect v-model="materialForm.id" :materials="distributionStock" :unit-name="unitName" aria-label="Материал цеха" />
                        <QuantityInputComponent v-model="materialForm.total" :precision="3" required class="form-control form-control-sm" placeholder="Общий расход" aria-label="Общий расход материала" />
                    </div>
                    <div v-if="materialPlan.error" class="text-danger my-2">{{ materialPlan.error }}</div>
                    <template v-if="materialPlan.rows.length">
                        <table class="table table-sm mt-2"><thead><tr><th>Дата</th><th>Смена</th><th>Объём работ</th><th>Было</th><th>Станет</th></tr></thead><tbody><tr v-for="r in materialPlan.rows" :key="r.id"><td>{{ dateLabel(r.date) }}</td><td>{{ r.shift }}</td><td>{{ quantityDisplay(r.quantity) }}</td><td>{{ quantityDisplay(r.oldMaterial) }}</td><td>{{ quantityDisplay(r.material) }}</td></tr></tbody></table>
                        <p>{{ materialPlan.delta < 0 ? 'Вернётся на склад' : 'Дополнительно со склада' }}: {{ quantityDisplay(Math.abs(materialPlan.delta)) }} {{ materialUnit(materialForm.id) }}</p>
                    </template>
                    <button class="btn btn-primary btn-sm me-2" :disabled="materialPlan.error || !materialPlan.rows.some(r=>r.material!==r.oldMaterial)">Применить</button><button type="button" class="btn btn-outline-secondary btn-sm" @click="materialForm=null">Отмена</button>
                </fieldset>
            </form>
            <!-- новый код chat: расчёт итогов только по строкам открытой группы -->
            <WorkGroupDistribution v-if="distributing" :rows="selectedGroup.rows" :busy="taskBusy" @cancel="distributing=false" @apply="saveDistribution"/>
            <form v-if="groupEdit" class="border rounded-3 bg-light p-2 mb-2" @submit.prevent="saveGroup">
                <fieldset :disabled="taskBusy" class="row g-2 align-items-end">
                    <label class="col-md-6">Наименование работы<input v-model="groupEdit.name" required class="form-control form-control-sm"></label>
                    <label class="col-md-3">Единица измерения<select v-model="groupEdit.unitID" class="form-select form-select-sm"><option :value="0">Без единицы</option><option v-for="unit in refs.units" :key="unit.ID" :value="unit.ID">{{ unit.name }}</option></select></label>
                    <!-- новый код chat: блок и позиция для всех исходных записей -->
                    <label class="col-md-4">Блок<select v-model="groupEdit.blockID" class="form-select form-select-sm" @change="groupEdit.positionID=0"><option :value="0">Без блока</option><option v-for="block in groupBlocks" :key="block.ID" :value="block.ID">{{ block.name }}</option></select></label>
                    <label class="col-md-5">Позиция<select v-model="groupEdit.positionID" class="form-select form-select-sm" @change="setGroupPosition"><option :value="0">Без позиции</option><option v-for="position in groupPositions" :key="position.ID" :value="position.ID">{{ position.number }} · {{ position.name }}</option></select></label>
                    <div class="col-auto d-flex gap-1"><button class="btn btn-primary btn-sm" :disabled="!groupChanged">Сохранить ({{ selectedGroup.rows.length }})</button><button type="button" class="btn btn-outline-secondary btn-sm" @click="groupEdit=null">Отмена</button></div>
                </fieldset>
            </form>
            <section v-if="selectedGroup.assigned" class="records" :inert="!!groupEdit || distributing || !!materialForm">
                <h3 class="record-caption"><i class="bi bi-journal-text"></i>Записи книги <span>{{ selectedGroup.rows.length }}</span></h3>
                <table class="table table-sm align-middle mb-0 record-table">
                    <thead><tr><th>Дата и смена</th><th>Наименование работы</th><th class="text-end">Объём</th><th class="text-end">Чел.-ч</th><th>Материалы</th><th class="text-center">Действия</th></tr></thead>
                    <TransitionGroup tag="tbody" name="detach-row">
                        <tr v-for="row in selectedGroup.rows" :key="row.task.ID" :class="{'table-primary':editingRow?.task.ID===row.task.ID}">
                            <td class="record-date">{{ dateLabel(row.date) }} <span class="text-secondary">Смена {{ row.shift.number }}</span></td>
                            <td class="record-name"><RouterLink :to="bookTaskLink(row)" title="Открыть в книге наряд-заданий">{{ row.task.name }}</RouterLink></td>
                            <td class="record-number" data-label="Объём">
                                <template v-if="workQuantity(row.task)">{{ quantityDisplay(workQuantity(row.task),3) }} <span v-if="row.task.unit_id" class="text-secondary">{{ unitName(row.task.unit_id) }}</span></template>
                                <span v-else class="text-danger">—</span>
                            </td>
                            <td class="record-number" data-label="Чел.-ч" :class="{'text-danger':hoursMissing(row.task)}">{{ hoursMissing(row.task)?'—':quantityDisplay(row.task.hours_hundredths,2) }}</td>
                            <td class="record-stock">
                                <div v-for="usage in row.task.materials" :key="usage.ID">{{ materialName(usage.material_id) }} <strong class="text-nowrap">{{ quantityDisplay(usage.quantity_thousandths) }} {{ materialUnit(usage.material_id) }}</strong></div>
                                <span v-if="!row.task.materials?.length" class="text-secondary">—</span>
                            </td>
                            <td class="record-controls">
                                <div class="d-flex justify-content-center gap-1">
                                    <button type="button" class="record-action" title="Изменить работу" aria-label="Изменить работу" :disabled="taskBusy||!!editingRow" @click="editingRow=row;taskError=''"><i class="bi bi-pencil"></i></button>
                                    <label class="record-action exclude" title="Не учитывать работу">
                                        <input type="checkbox" class="visually-hidden" aria-label="Не учитывать работу" :checked="row.task.accounted" :disabled="taskBusy||!!editingRow" @change="toggleAccounted(row,$event)">
                                        <i class="bi bi-slash-circle"></i>
                                    </label>
                                    <button type="button" class="record-action detach" title="Отвязать от группы" aria-label="Отвязать от группы" :disabled="taskBusy||!!editingRow" @click="detachRows([row])"><i class="bi bi-arrow-return-left"></i></button>
                                </div>
                            </td>
                        </tr>
                    </TransitionGroup>
                </table>
                <div class="record-total">
                    <strong>Итого</strong>
                    <span>Объём <strong :class="{'text-danger':selectedGroup.missingQuantity}">{{ quantityDisplay(selectedGroup.quantity,3) }} {{ unitName(selectedGroup.unitID) }}</strong></span>
                    <span>Чел.-ч <strong :class="{'text-danger':selectedGroup.missingHours}">{{ quantityDisplay(selectedGroup.hours,2) }}</strong></span>
                </div>
            </section>
            <p v-if="selectedGroup.assigned && (selectedGroup.missingQuantity || selectedGroup.missingHours)" class="small text-secondary mt-2 mb-0">
                <i class="bi bi-info-circle text-danger me-1"></i>Пропуски учтены как нули. Неполные итоги выделены красным.
            </p>
            <section v-if="selectedGroup.assigned && selectedGroup.materials.length && !groupEdit && !distributing && !materialForm && !editingRow" class="records mt-3">
                <h3 class="record-caption"><i class="bi bi-box-seam"></i>Материалы группы <span>{{ selectedGroup.materials.length }}</span></h3>
                <div v-for="item in selectedGroup.materials" :key="item.id" class="record-material">
                    <span class="me-auto">{{ materialName(item.id) }}</span>
                    <strong class="text-nowrap">{{ quantityDisplay(item.quantity) }} {{ materialUnit(item.id) }}</strong>
                    <button type="button" class="record-action remove" title="Удалить из группы" :disabled="taskBusy" :aria-label="'Удалить материал ' + materialName(item.id)" @click="removeGroupMaterial(item)"><i class="bi bi-trash"></i></button>
                </div>
            </section>
            <template v-if="selectedGroup.assigned && !editingRow && !groupEdit && !distributing && !materialForm" #footer>
                <button type="button" class="btn btn-sm btn-outline-danger me-auto" :disabled="taskBusy" @click="confirmDetachAll"><i class="bi bi-arrow-return-left me-2"></i>Вернуть все записи в список</button>
                <button type="button" class="btn btn-sm btn-primary px-3" :disabled="taskBusy" @click="closeTaskDialog">Закрыть</button>
            </template>
        </WorkOrderDialog>
    </div>
</template>
<script setup>
import { Tooltip } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
// --------- новый код chat: только чтение сохранённой книги, без отдельного хранения итогов
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import MultiSelect from '../../MultiSelect.vue';
import WorkLabelFilters from './WorkLabelFilters.vue';
import WorkLabelSuggestions from './WorkLabelSuggestions.vue';
import WorkOrderTaskEditComponent from './WorkOrderTaskEditComponent.vue'; // новый код chat
import WorkOrderDialog from './WorkOrderDialog.vue'; // новый код chat
import WorkGroupDistribution from './WorkGroupDistribution.vue'; // новый код chat
import WorkOrderMaterialSelect from './WorkOrderMaterialSelect.vue'; // новый код chat
import QuantityInputComponent from '../../QuantityInputComponent.vue';
import {materialPreview} from './workGroupDistribution.js'; // новый код chat
import { emptyWorkReferences, quantityDisplay, workError, workQuantity, workLabelRows } from './workOrderHelpers'; // новый код chat: объёмы до тысячных
const route=useRoute();
const book=ref(null),refs=ref(emptyWorkReferences()),materials=ref([]),loading=ref(false),error=ref('');
const positionID=ref(0); // новый код chat: выбор только через кнопки позиций
const selectedGroup=ref(null); // новый код chat
// --------- новый код chat: применяем только изменённые поля, версии общие для работ одной смены
const groupEdit=ref(null);
// новый код chat: без выбранного блока доступны все позиции цеха.
const groupBlocks=computed(()=>refs.value.blocks.filter(block=>selectedGroup.value?.rows.every(row=>row.shift.workshop_id===block.workshop_id)));
const groupPositions=computed(()=>refs.value.positions.filter(position=>groupBlocks.value.some(block=>block.ID===position.block_id) && (!groupEdit.value?.blockID || position.block_id===groupEdit.value.blockID)));
function setGroupPosition(){
    const position=refs.value.positions.find(item=>item.ID===groupEdit.value.positionID);
    if(position)groupEdit.value.blockID=position.block_id;
}
const locationChanged=computed(()=>groupEdit.value && (groupEdit.value.blockID!==groupEdit.value.originalBlock || groupEdit.value.positionID!==groupEdit.value.originalPosition));
const groupChanged=computed(()=>groupEdit.value && groupEdit.value.name.trim() && (locationChanged.value || groupEdit.value.name!==selectedGroup.value?.name || groupEdit.value.unitID!==(selectedGroup.value?.unitID||0)));
function startGroupEdit(){
    taskError.value='';
    const task=selectedGroup.value.rows[0].task;
    const positionID=task.position_id||0;
    const blockID=refs.value.positions.find(position=>position.ID===positionID)?.block_id||task.block_id||0;
    groupEdit.value={name:selectedGroup.value.name,unitID:selectedGroup.value.unitID||0,blockID,positionID,originalBlock:blockID,originalPosition:positionID};
}
async function saveGroup(){
    if(taskBusy.value || !groupChanged.value)return;
    const group=selectedGroup.value;
    const changes={label_id:group.rows[0].task.label_id};
    if(groupEdit.value.name!==group.name || groupEdit.value.unitID!==group.unitID){
        changes.name=groupEdit.value.name.trim();
        changes.unit_id=groupEdit.value.unitID;
    }
    if(locationChanged.value){
        changes.location={block_id:groupEdit.value.blockID,position_id:groupEdit.value.positionID};
    }
    await persistGroup(group,changes);
}
async function persistGroup(group,changes){
    const rows=group.rows.map(({task,shift})=>({id:task.ID,shift_id:shift.ID,version:shift.version}));
    taskBusy.value=true;taskError.value='';
    try {
        const payload={rows,...changes};
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,payload);
        if(selectedGroup.value!==group)return;
        const {data}=await api.get(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}`);
        if(selectedGroup.value!==group)return;
        book.value.shifts=data.shifts;
        if(payload.location)positionID.value=taskSelection(payload.location,group.rows[0].shift);
        groupEdit.value=null;
        selectedGroup.value=groupedRows.value.find(item=>item.rows.some(row=>row.task.ID===rows[0].id))||null;
        if(draft.value)closeLabel();
    }catch(e){
        if(draft.value)labelError.value=workError(e);
        else taskError.value=workError(e);
    }finally{taskBusy.value=false;}
}
// Материалы распределяем по объёмам ведомости, работы — по исходным записям.
const distributionRows=computed(()=>(selectedGroup.value?.rows||[]).map(row=>
    row.task.report_volume==null?row:{...row,task:{...row.task,quantity_thousandths:row.task.report_volume}}));
function confirmDetachAll(){
    const group=selectedGroup.value;
    if(!group || taskBusy.value)return;
    if(confirm(`Вернуть все записи работы «${group.name}» в список нераспределённых?\n\nКоличество записей: ${group.rows.length}. Исходные записи останутся в книге.`)){
        detachRows(group.rows);
    }
}
async function detachRows(rows){
    if(taskBusy.value)return;
    taskBusy.value=true;
    labelError.value='';
    try{
        await saveLabel({Detach:true,Tasks:rows.map(r=>r.task.ID)},selectedGroup.value);
        taskError.value=labelError.value;
    }finally{taskBusy.value=false;}
}
const distributing=ref(false);
async function saveDistribution(plan){
    if(taskBusy.value)return;
    const group=selectedGroup.value;
    const rows=group.rows.map(({task,shift},i)=>{
        const r=plan[i], patch={id:task.ID,shift_id:shift.ID,version:shift.version};
        if(r.writeQuantity)patch.quantity_thousandths=r.quantity;
        if(r.hours!==r.oldHours)patch.hours_hundredths=r.hours;
        return patch;
    });
    taskBusy.value=true;taskError.value='';
    try {
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,{rows,label_id:group.rows[0].task.label_id});
        if(selectedGroup.value!==group)return;
        const shifts=new Set();
        group.rows.forEach(({task,shift},i)=>{
            const patch=rows[i];
            if(patch.quantity_thousandths!=null){
                if(plan[i].differentUnit)task.report_volume=patch.quantity_thousandths;
                else{
                    task.report_volume=null;
                    if(!task.unit_id)task.unit_id=task.report_unit;
                    task.quantity_thousandths=patch.quantity_thousandths;
                    task.quantity_hundredths=Math.trunc(patch.quantity_thousandths/10);
                }
            }
            if(patch.hours_hundredths!=null){task.hours_hundredths=patch.hours_hundredths;task.hours_not_specified=false;}
            shifts.add(shift);
        });
        for(const shift of shifts)shift.version++;
        distributing.value=false;
        selectedGroup.value=groupedRows.value.find(item=>item.key===group.key)||null;
    }catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
}
const materialForm=ref(null);
const groupStock=computed(()=>materials.value.filter(m=>selectedGroup.value?.rows.every(r=>r.shift.workshop_id===m.workshop_id)));
// новый код chat: к остатку добавляем уже списанное на выбранные работы.
const distributionStock=computed(()=>{
    const assigned=new Map();
    for(const row of selectedGroup.value?.rows||[]){
        for(const usage of row.task.materials||[]){
            assigned.set(usage.material_id,(assigned.get(usage.material_id)||0)+usage.quantity_thousandths);
        }
    }
    return groupStock.value.map(m=>({...m,available:m.balance+(assigned.get(m.ID)||0)}));
});
const materialPlan=computed(()=>{
    const form=materialForm.value;
    if(!form?.id || !form.total.trim())return {rows:[]};
    try {
        const rows=materialPreview(distributionRows.value,form.id,form.total);
        const delta=rows.reduce((s,r)=>s+r.material-r.oldMaterial,0);
        const stock=groupStock.value.find(m=>m.ID===form.id);
        return {rows,delta,error:!stock || delta>stock.balance?'На складе недостаточно материала':''};
    }catch(e){return {rows:[],error:e.message};}
});
function markGroup(){
    if(confirm('Отметить все записи группы как «Не учтена»?'))saveGroupUsage({accounted:true});
}
// новый код chat: обнуление расхода выбранного материала во всех строках группы
function removeGroupMaterial(item){
    if(taskBusy.value)return;
    const amount=quantityDisplay(item.quantity)+' '+materialUnit(item.id);
    if(confirm('Удалить «'+materialName(item.id)+'» из работ этой группы? На склад вернётся '+amount+'.')){
        saveGroupUsage({material_id:item.id},materialPreview(distributionRows.value,item.id,'0'));
    }
}
function applyMaterial(){
    if(!materialPlan.value.error && materialPlan.value.rows.length)saveGroupUsage({material_id:materialForm.value.id},materialPlan.value.rows);
}
async function saveGroupUsage(fields,plan=[]){
    if(taskBusy.value)return;
    const group=selectedGroup.value;
    const rows=group.rows.map(({task,shift},i)=>{
        const row={id:task.ID,shift_id:shift.ID,version:shift.version};
        if(plan[i] && plan[i].oldMaterial!==plan[i].material)row.material_quantity=plan[i].material;
        return row;
    });
    taskBusy.value=true;taskError.value='';
    try{
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,{...fields,rows,label_id:group.rows[0].task.label_id});
        if(selectedGroup.value!==group)return;
        const shifts=new Set();
        const stock=materials.value.find(m=>m.ID===fields.material_id);
        group.rows.forEach(({task,shift},i)=>{
            shifts.add(shift);
            if(fields.accounted)task.accounted=true;
            if(rows[i].material_quantity!=null){
                task.materials=(task.materials||[]).filter(m=>m.material_id!==stock.ID);
                if(plan[i].material)task.materials.push({material_id:stock.ID,quantity_thousandths:plan[i].material});
                stock.balance+=plan[i].oldMaterial-plan[i].material;
            }
        });
        for(const shift of shifts)shift.version++;
        // новый код chat: после распределения возвращаемся к обновлённой группе.
        materialForm.value=null;
        selectedGroup.value=fields.accounted ? null : groupedRows.value.find(item=>item.key===group.key);
    }catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
}
watch(selectedGroup,()=>{groupEdit.value=null;distributing.value=false;materialForm.value=null;});
// --------- конец нового кода chat
// --------- новый код chat: адресное сохранение без перезагрузки смены
const editingRow=ref(null),taskBusy=ref(false),taskError=ref('');
const editPanel=ref(null);
function openBookEditor(group){
    taskError.value='';
    selectedGroup.value=group;
    editingRow.value=group.rows[0];
}
watch(editingRow,row=>{
    if(row){editPanel.value?.focus({preventScroll:true});editPanel.value?.scrollIntoView({block:'start'});}
},{flush:'post'});
const taskEditor=ref(null);
const closeTaskDialog=()=>{
    if(taskBusy.value)return;
    if(taskEditor.value?.hasChanges&&!confirm('Закрыть окно без сохранения изменений работы?'))return;
    editingRow.value=null;
    taskError.value='';
    selectedGroup.value=null;
};
const bookTaskLink=row=>({name:'agreement-work-orders',params:{id:route.params.id},query:{book:route.params.bookId,date:row.date,task:row.task.ID}});
function finishTaskEdit(){
    editingRow.value=null;
    if(!selectedGroup.value?.assigned)selectedGroup.value=null;
}
const taskSaved=(row,data)=>{
    for(const usage of row.task.materials||[]){const material=materials.value.find(m=>m.ID===usage.material_id);if(material)material.balance+=usage.quantity_thousandths;}
    for(const usage of data.task.materials||[]){const material=materials.value.find(m=>m.ID===usage.material_id);if(material)material.balance-=usage.quantity_thousandths;}
    Object.assign(row.task,data.task);row.shift.version=data.version;
    finishTaskEdit();
    if(!selectedGroup.value || row.task.accounted){selectedGroup.value=null;return;}
    // После смены позиции окно закрывается, чтобы не показывать данные другого раздела.
    if(taskSelection(row.task,row.shift)!==positionID.value){selectedGroup.value=null;return;} // новый код chat
    selectedGroup.value=groupedRows.value.find(group=>group.rows.some(item=>item.task.ID===data.task.ID))||null;
};
const toggleAccounted=async(row,event)=>{
    const value=event.target.checked;event.target.checked=!!row.task.accounted;
    if(taskBusy.value)return;taskBusy.value=true;taskError.value='';
    try{const {data}=await api.patch(`/agreements/${route.params.id}/work-orders/tasks/${row.task.ID}`,{version:row.shift.version,accounted:value});taskSaved(row,data);}
    catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
};
// --------- конец нового кода chat
// --------- новый код chat: выгрузка всей книги независимо от выбранных фильтров
const exporting=ref(false);
const excelDialog=ref(false), exportMode=ref('month'), excelError=ref('');
// --------- новый код chat: одна общая граница для двух частей месяца
const firstPeriodEnd=ref('');
function shiftDate(value, days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const date=new Date(value+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()+days);
    return date.toISOString().slice(0,10);
}
const secondPeriodStart=computed({
    get:()=>shiftDate(firstPeriodEnd.value,1),
    set:value=>{ firstPeriodEnd.value=shiftDate(value,-1); }
});
const selectedPeriod=computed(()=>({from:dateFrom.value || monthStart.value,to:dateTo.value || monthEnd.value}));
function openExcelDialog(){
    exportMode.value=dateFrom.value || dateTo.value ? 'selected' : 'month';
    firstPeriodEnd.value=monthStart.value.slice(0,8)+'15';
    excelError.value='';
    excelDialog.value=true;
}
const periodError=computed(()=>{
    if(exportMode.value==='selected'){
        if(!dateFrom.value && !dateTo.value)return 'Укажите период работ на странице «Работы».';
        return invalidDates.value ? 'Проверьте даты периода на странице «Работы».' : '';
    }
    if(exportMode.value!=='periods')return '';
    if(!firstPeriodEnd.value)return 'Выберите конец первого периода или начало второго.';
    if(firstPeriodEnd.value<monthStart.value || firstPeriodEnd.value>=monthEnd.value)return 'В каждом периоде должен быть хотя бы один день выбранного месяца.';
    return '';
});
// --------- конец нового кода chat
// --------- новый код chat: ведомость выбранной позиции, виртуальные группы недоступны
const statementExporting=ref(false);
const canExportStatement=computed(()=>typeof positionID.value==='number'?positionID.value>0:/^block:[1-9]\d*$/.test(String(positionID.value))); // новый код chat
const exportStatement=async(all=false)=>{
    all=all===true; // новый код chat: событие клика одиночной кнопки не включает общую выгрузку
    if(statementExporting.value||!book.value||(!all&&!canExportStatement.value))return;
    const id=route.params.id,bookId=route.params.bookId,position=positionID.value;
    const block=String(position).startsWith('block:')?String(position).slice(6):''; // новый код chat
    const name=String(block?selectedPosition.value?.name||block:selectedPosition.value?.number||position).replace(/[\\/:*?"<>|]/g,'_');
    const period=`${String(book.value.month).padStart(2,'0')}_${book.value.year}`;
    statementExporting.value=true;error.value='';
    try{
        const path=all?`/agreements/${id}/work-orders/books/${bookId}/statements/all`:block?`/agreements/${id}/work-orders/books/${bookId}/blocks/${block}/statement`:`/agreements/${id}/work-orders/books/${bookId}/positions/${position}/statement`; // новый код chat
        const {data}=await api.get(path,{responseType:'blob'});
        const url=URL.createObjectURL(data),link=document.createElement('a');link.href=url;link.download=all?`Ведомости_все_позиции_${period}.zip`:`Ведомость_поз_${name}_${period}.xlsx`; // новый код chat
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){if(String(route.params.id)===String(id)&&String(route.params.bookId)===String(bookId))error.value=e.response?.data instanceof Blob?await e.response.data.text():workError(e);}
    finally{statementExporting.value=false;}
};
// --------- конец нового кода chat
const exportExcel=async()=>{
    if(exporting.value||!book.value||periodError.value)return;
    const id=route.params.id,bookId=route.params.bookId,month=book.value.month,year=book.value.year;
    const compare=exportMode.value==='periods';
    const params=compare ? {from1:monthStart.value,to1:firstPeriodEnd.value,from2:secondPeriodStart.value,to2:monthEnd.value}
        : exportMode.value==='selected' ? selectedPeriod.value : {};
    exporting.value=true;excelError.value='';
    try{
        const response=await api.get(`/agreements/${id}/work-orders/books/${bookId}/positions/excel`,{responseType:'blob',params});
        if(id!==route.params.id || bookId!==route.params.bookId)return;
        const url=URL.createObjectURL(response.data),link=document.createElement('a');
        const suffix=compare ? `${params.from1}_${params.to1}__${params.from2}_${params.to2}`
            : params.from ? `${params.from}_${params.to}` : `${String(month).padStart(2,'0')}_${year}`;
        link.href=url;link.download=`Работы_по_позициям_${suffix}.xlsx`;
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
        excelDialog.value=false;
    }catch(e){if(id===route.params.id && bookId===route.params.bookId)excelError.value=e.response?.data instanceof Blob?await e.response.data.text():workError(e);}
    finally{exporting.value=false;}
};
// --------- конец нового кода chat
let version=0;
const monthLabel=computed(()=>book.value?new Date(book.value.year,book.value.month-1,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'');
// --------- новый код chat: естественная сортировка блоков и номеров позиций
const positionGroups=computed(()=>refs.value.blocks.map(block=>({
    id:block.ID,name:block.name,shop:refs.value.workshops.find(shop=>shop.ID===block.workshop_id)?.name||'Цех',
    // новый код chat: «Нет» принадлежит конкретному блоку, включая блоки без позиций
    positions:[...refs.value.positions.filter(position=>position.block_id===block.ID).sort((a,b)=>a.number.localeCompare(b.number,'ru',{numeric:true})),{ID:`block:${block.ID}`,number:'Нет',name:`Без позиции · ${block.name}`,block_id:block.ID}]
        .filter(position=>usedPositions.value.has(position.ID)) // новый код chat: только позиции с работами за период
})).filter(group=>group.positions.length).sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true})||a.shop.localeCompare(b.shop,'ru',{numeric:true})||a.id-b.id));
// новый код chat: учитываем цех смены, даже если у работы нет ни блока, ни позиции.
const workshopPositions=computed(()=>{
    const shops=new Map(refs.value.workshops.map(shop=>[`shop:${shop.ID}`,shop.name]));
    const options=[];
    for(const key of usedPositions.value){
        if(typeof key!=='string' || !key.startsWith('shop:'))continue;
        const id=Number(key.slice(5));
        options.push({ID:key,name:shops.get(key)||(id?`Цех ${id}`:'Цех не указан')});
    }
    return options.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}));
});
const positions=computed(()=>[...positionGroups.value.flatMap(group=>group.positions),...workshopPositions.value]);
// --------- конец нового кода chat
const selectedPosition=computed(()=>positions.value.find(position=>position.ID===positionID.value));
// --------- новый код chat: классификация без смешивания блоков и обычных позиций
const taskSelection=(task,shift)=>task.position_id || (task.block_id?`block:${task.block_id}`:`shop:${shift.workshop_id||0}`);
const selectionTitle=computed(()=>{
    if(String(positionID.value).startsWith('shop:'))return selectedPosition.value?.name||''; // новый код chat
    if(String(positionID.value).startsWith('block:')){
        const group=positionGroups.value.find(group=>`block:${group.id}`===positionID.value);
        return `Без позиции · ${group?.name||'Блок'} · ${group?.shop||'Цех'}`;
    }
    return `Позиция ${selectedPosition.value?.number||''} · ${selectedPosition.value?.name||''}`;
});
// --------- конец нового кода chat
// новый код chat: отмечаем позиции с работами и открываем первую доступную позицию
const dateFrom=ref(''), dateTo=ref('');
const resetDates=()=>{ dateFrom.value=''; dateTo.value=''; };
const monthStart=computed(()=>book.value ? `${book.value.year}-${String(book.value.month).padStart(2,'0')}-01` : '');
const monthEnd=computed(()=>book.value ? monthStart.value.slice(0,8)+new Date(book.value.year,book.value.month,0).getDate() : '');
const invalidDates=computed(()=>[dateFrom.value,dateTo.value].some(d=>d && (d<monthStart.value || d>monthEnd.value)) || !!(dateFrom.value && dateTo.value && dateFrom.value>dateTo.value));
const periodShifts=computed(()=>{
    if(invalidDates.value)return [];
    const start=dateFrom.value || monthStart.value, end=dateTo.value || monthEnd.value;
    const days=new Set((book.value?.days||[]).filter(d=>d.date>=start && d.date<=end).map(d=>d.ID));
    return (book.value?.shifts||[]).filter(s=>days.has(s.day_id));
});
const usedPositions=computed(()=>new Set(periodShifts.value.flatMap(shift=>(shift.tasks||[]).map(task=>taskSelection(task,shift))))); // новый код chat
// --------- новый код chat: последняя позиция сохраняется отдельно для договора и книги
const positionStorageKey=()=>`work-order-position:${route.params.id}:${route.params.bookId}`;
watch([positions,positionID],()=>{
    if(loading.value||!book.value)return;
    if(!positions.value.some(position=>position.ID===positionID.value))positionID.value=positions.value[0]?.ID||0;
    try{
        if(positionID.value)localStorage.setItem(positionStorageKey(),String(positionID.value));
        else localStorage.removeItem(positionStorageKey());
    }catch{/* Недоступное хранилище не мешает переключению позиций. */}
});
// --------- конец нового кода chat
const unitName=id=>refs.value.units.find(unit=>unit.ID===id)?.name||'—';
// новый код chat: различаем одноимённые материалы двух владельцев.
const materialName=id=>{
    const material=materials.value.find(item=>item.ID===id);
    return material ? `${material.name} · ${material.is_contractor ? 'подрядчика' : 'заказчика'}` : `Материал № ${id}`;
};
const materialUnit=id=>unitName(materials.value.find(material=>material.ID===id)?.unit_id);
const dateLabel=date=>date?date.split('-').reverse().join('.'):'—';
const rows=computed(()=>{
    const days=new Map((book.value?.days||[]).map(day=>[day.ID,day.date]));
    return periodShifts.value.flatMap(shift=>(shift.tasks||[]).filter(task=>positionID.value&&taskSelection(task,shift)===positionID.value).map(task=>({task,shift,date:days.get(shift.day_id)||''}))).sort((a,b)=>a.date.localeCompare(b.date)||a.shift.number-b.shift.number||a.task.ID-b.task.ID); // новый код chat
});
// --------- новый код chat: суммы в целых сотых/тысячных, без сложения разных единиц
const hoursMissing=task=>task.hours_not_specified||task.hours_hundredths==null;
const sumMaterials=source=>{
    const totals=new Map();
    for(const row of source)for(const usage of row.task.materials||[])totals.set(usage.material_id,(totals.get(usage.material_id)||0)+usage.quantity_thousandths);
    return [...totals].map(([id,quantity])=>({id,quantity})).sort((a,b)=>materialName(a.id).localeCompare(materialName(b.id),'ru'));
};
const groupedRows=computed(()=>{
    const groups=new Map();
    for(const row of rows.value){
        const task=row.task;
        const key=task.label_id && !task.accounted
            ? 'label:'+JSON.stringify([task.report_group,task.label_id,task.report_name,task.report_unit])
            : 'task:'+task.ID;
        if(!groups.has(key))groups.set(key,{key,accounted:!!task.accounted,name:task.name,unitID:task.unit_id,rows:[],quantity:0,hours:0,missingQuantity:false,missingHours:false});
        const group=groups.get(key);
        group.rows.push(row);
        if(task.label_id && !task.accounted){
            group.name=task.report_name;
            group.unitID=task.report_unit;
            group.assigned=true;
        }
        group.quantity+=(group.assigned?task.report_volume:null)??workQuantity(task)??0;
        group.hours+=hoursMissing(task)?0:task.hours_hundredths;
        group.missingQuantity||=!((group.assigned?task.report_volume:null)??workQuantity(task));
        group.missingHours||=hoursMissing(task);
    }
    return [...groups.values()].map(group=>({...group,materials:sumMaterials(group.rows)})).sort((a,b)=>Number(a.accounted)-Number(b.accounted)||a.name.trim().localeCompare(b.name.trim(),'ru',{sensitivity:'base',numeric:true})); // новый код chat: работы по алфавиту, отмеченные остаются внизу
});
// новый код chat: выбор записей не меняет исходный текст смены.
const reports=computed(()=>groupedRows.value.filter(g=>g.assigned));
const unassigned=computed(()=>groupedRows.value.filter(g=>!g.assigned));
// Индикаторы и список используют один критерий распределения.
const isAvailable=task=>!task.label_id&&!task.accounted;
const available=computed(()=>rows.value.filter(r=>isAvailable(r.task)));
// Проверяем исходные записи книги за период, независимо от объёма для ведомости.
// Подсказка маркера обновляется при изменении записей книги.
const vBookTooltip={
    mounted(el,{value}){
        new Tooltip(el,{title:value,container:'body',customClass:'work-book-indicator',animation:false});
    },
    updated(el,{value,oldValue}){
        if(value!==oldValue)Tooltip.getInstance(el)?.setContent({'.tooltip-inner':value});
    },
    beforeUnmount(el){Tooltip.getInstance(el)?.dispose();}
};
const bookIndicators=computed(()=>{
    const days=new Map((book.value?.days||[]).map(day=>[day.ID,day.date]));
    const groups=new Map();
    for(const shift of periodShifts.value){
        for(const task of shift.tasks||[]){
            if(task.accounted)continue; // «Не учтён» исключает запись из всех маркеров.
            const key=taskSelection(task,shift);
            // Одна запись может одновременно попасть в несколько подсказок.
            if(!groups.has(key))groups.set(key,{volume:[],hours:[],pending:[]});
            const lists=groups.get(key);
            const line=`${dateLabel(days.get(shift.day_id))} · Смена ${shift.number} · ${task.name}`;
            if(isAvailable(task))lists.pending.push(line);
            if(hoursMissing(task))lists.hours.push(line);
            if(!workQuantity(task))lists.volume.push(line);
        }
    }
    const dots=[
        {kind:'volume',title:'В книге есть работы без объёма'},
        {kind:'hours',title:'В книге есть работы без часов'},
        {kind:'pending',title:'Есть нераспределённые работы'}
    ];
    return new Map([...groups].map(([key,lists])=>[key,dots
        .filter(dot=>lists[dot.kind].length)
        .map(({kind,title})=>({kind,title:[title,...lists[kind]].join('\n')}))
    ]));
});
const picked=ref([]),draft=ref(null),volume=ref(''),labelError=ref(''),savingLabel=ref(false);
const chosen=computed(()=>available.value.filter(r=>picked.value.includes(r.task.ID)));
// Редактор общей работы не меняет отметки в списке нераспределённых записей.
const labelRows=computed(()=>selectedGroup.value?.rows??chosen.value);
const mixed=computed(()=>labelRows.value.some(r=>r.task.unit_id!==draft.value?.UnitID));
// Суммируем в тысячных. Автоматический итог сохраняет объёмы по датам книги.
const bookVolume=computed(()=>labelRows.value.reduce((sum,{task})=>
    task.unit_id===draft.value?.UnitID ? sum+workQuantity(task) : sum,0));
const manualVolume=computed(()=>volume.value!=='' && Number(volume.value)!==bookVolume.value/1000);
function fillBookVolume(){
    const group=selectedGroup.value;
    const total=group && draft.value?.UnitID===group.unitID ? group.quantity : bookVolume.value;
    volume.value=total ? total/1000 : '';
}
watch(()=>draft.value?.UnitID,fillBookVolume);
watch([positionID,book,dateFrom,dateTo],()=>{picked.value=[];draft.value=null;labelError.value='';});
// Перечень задаёт только название и единицу новой самостоятельной работы.
const labels=ref([]),selectedLabel=ref(0);
function labelOptions(items){
    return [{ID:0,title:selectedGroup.value?.name||'Новое наименование'},...items.map(l=>{
        // Место выполнения показываем только в списке, без названия оборудования.
        const place=l.Places?.[0];
        const prefix=place?.Position?.split(' · ')[0].trim()||place?.Block||place?.Shop;
        const title=[prefix,l.Name,unitName(l.UnitID),l.average+' чел.-ч/ед.'].filter(Boolean).join(' · ');
        return {ID:l.rowKey,title};
    })];
}
const labelSelection=computed({
    get:()=>[selectedLabel.value],
    set:ids=>{
        const label=labels.value.find(l=>l.rowKey===ids[0]);
        const task=labelRows.value[0].task;
        selectedLabel.value=label?.rowKey||0;
        draft.value.Name=label?.Name??selectedGroup.value?.name??task.name;
        draft.value.UnitID=label?.UnitID??selectedGroup.value?.unitID??task.unit_id;
        if(!selectedGroup.value)fillBookVolume();
    }
});
function closeLabel(){
    draft.value=null;
    labelError.value='';
}
async function startLabel(){
    if(!labelRows.value.length)return;
    labelError.value='';
    labels.value=[];
    selectedLabel.value=0;
    const task=labelRows.value[0].task;
    draft.value={Name:selectedGroup.value?.name??task.name,UnitID:selectedGroup.value?.unitID??task.unit_id};
    fillBookVolume();
    const current=draft.value;
    try{
        const {data}=await api.get('/agreements/'+route.params.id+'/work-orders/labels');
        if(draft.value===current)labels.value=workLabelRows(data);
    }catch(e){
        if(draft.value===current)labelError.value=workError(e);
    }
}
function assignLabel(){
    const amount=manualVolume.value?Math.round(Number(volume.value)*1000):null;
    if(amount!==null&&(!Number.isSafeInteger(amount)||amount<0)){labelError.value='Проверьте объём';return;}
    const group=selectedGroup.value;
    if(group){
        if(taskBusy.value)return;
        const task=group.rows[0].task;
        const report={group:task.report_group||''};
        if(draft.value.UnitID!==group.unitID || Math.round(Number(volume.value)*1000)!==group.quantity){
            if(amount===null)report.automatic=true;
            else report.volume=amount;
        }else if(draft.value.Name.trim()===group.name)return closeLabel();
        return persistGroup(group,{label_id:task.label_id,name:draft.value.Name.trim(),unit_id:draft.value.UnitID,report});
    }
    saveLabel({...draft.value,Volume:amount,Tasks:chosen.value.map(r=>r.task.ID)});
}
// Переносим весь выбор в конкретную группу, независимо от совпадений названий.
const dragging=ref(false),dropKey=ref(null),dragBadge=ref(null);
const pendingKey=ref(null),received=ref(null);
let receivedTimer;
function clearReceipt(){
    clearTimeout(receivedTimer);
    received.value=null;
}
onBeforeUnmount(clearReceipt);
watch([positionID,dateFrom,dateTo],clearReceipt);
const isPicked=group=>!group.accounted && picked.value.includes(group.rows[0].task.ID);
// Событие мыши не различает левый и правый Ctrl.
let leftCtrl=false;
function trackCtrl(event){
    if(event.code==='ControlLeft')leftCtrl=event.type==='keydown';
}
function resetCtrl(){leftCtrl=false;}
// Ctrl+Enter открывает форму для выделенных записей книги.
function createWorkShortcut(event){
    if(event.key!=='Enter'||!event.ctrlKey||event.altKey||event.shiftKey||event.metaKey)return;
    if(event.defaultPrevented||event.isComposing||draft.value||selectedGroup.value||excelDialog.value)return;
    if(!chosen.value.length||savingLabel.value||loading.value||dragging.value)return;
    event.preventDefault();
    if(!event.repeat)startLabel();
}
onMounted(()=>{
    window.addEventListener('keydown',createWorkShortcut);
    window.addEventListener('keydown',trackCtrl,true);
    window.addEventListener('keyup',trackCtrl,true);
    window.addEventListener('blur',resetCtrl);
});
onBeforeUnmount(()=>{
    window.removeEventListener('keydown',createWorkShortcut);
    window.removeEventListener('keydown',trackCtrl,true);
    window.removeEventListener('keyup',trackCtrl,true);
    window.removeEventListener('blur',resetCtrl);
});
function toggleBookRow(event,group){
    if(!leftCtrl || !event.ctrlKey || event.button!==0 || group.accounted || savingLabel.value)return;
    if(event.target.closest('input[type="checkbox"]'))return;
    event.stopPropagation();
    const id=group.rows[0].task.ID;
    picked.value=isPicked(group)?picked.value.filter(item=>item!==id):[...picked.value,id];
}
function startDrag(event,group){
    if(!isPicked(group)||savingLabel.value){event.preventDefault();return;}
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain','Выбрано записей: '+chosen.value.length);
    clearReceipt();
    if(dragBadge.value)event.dataTransfer.setDragImage(dragBadge.value,16,16);
    dragging.value=true;
}
function dragOver(event,group){
    if(!dragging.value)return;
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    dropKey.value=group.key;
}
function leaveTarget(event){
    if(!event.currentTarget.contains(event.relatedTarget))dropKey.value=null;
}
function endDrag(){
    dragging.value=false;
    dropKey.value=null;
}
function dropRows(group){
    if(!dragging.value)return;
    endDrag();
    attachRows(group);
}
async function attachRows(group){
    if(savingLabel.value||!chosen.value.length)return;
    const target=group.rows[0].task;
    if(chosen.value.some(({task})=>task.unit_id!==group.unitID && workQuantity(task)) &&
        !confirm('Единицы измерения различаются. В итог войдут только объёмы в единице выбранной работы. Добавить записи?'))return;
    labelError.value='';
    clearReceipt();
    pendingKey.value=group.key;
    const tasks=chosen.value.map(r=>r.task.ID);
    const saved=await saveLabel({TargetTaskID:target.ID,TargetGroup:target.report_group||'',Tasks:tasks});
    pendingKey.value=null;
    if(saved){
        received.value={key:group.key,count:tasks.length,name:group.name};
        receivedTimer=setTimeout(clearReceipt,1800);
    }
}
watch(picked,endDrag);
async function saveLabel(payload,openGroup=null){
    if(savingLabel.value)return;
    const source=book.value,path='/agreements/'+route.params.id+'/work-orders';
    savingLabel.value=true;
    try{
        await api.post(path+'/labels',{...payload,BookID:source.ID});
        const detail=await api.get(path+'/books/'+source.ID);
        if(book.value===source){
            // Обновляем строки без замены книги, чтобы окно оставалось открытым.
            if(openGroup && selectedGroup.value===openGroup){
                source.shifts=detail.data.shifts;
                selectedGroup.value=groupedRows.value.find(group=>group.key===openGroup.key)||null;
            }else{
                book.value=detail.data;
            }
            return true;
        }
    }catch(e){labelError.value=workError(e);}
    finally{savingLabel.value=false;}
}
const totalHours=computed(()=>groupedRows.value.filter(group=>!group.accounted).reduce((sum,group)=>sum+group.hours,0)); // новый код chat
const materialTotals=computed(()=>sumMaterials(rows.value.filter(row=>!row.task.accounted))); // новый код chat: списания склада остаются неизменными
watch([positionID,book,dateFrom,dateTo],()=>{selectedGroup.value=null;});
// --------- конец нового кода chat
const load=async()=>{
    const current=++version,id=route.params.id,bookId=route.params.bookId;
    resetDates(); // новый код chat: новая книга открывается за весь месяц
    excelDialog.value=false;
    loading.value=true;error.value='';book.value=null;positionID.value=0; // новый код chat
    try{
        const [detail,references,stock]=await Promise.all([api.get(`/agreements/${id}/work-orders/books/${bookId}`),api.get(`/agreements/${id}/work-references`),api.get(`/agreements/${id}/warehouse`)]);
        if(current!==version)return;
        book.value=detail.data;refs.value=references.data;materials.value=stock.data;
        // новый код chat: восстанавливаем позицию после загрузки актуальных справочников
        let savedPosition=0;
        try{
            const saved=localStorage.getItem(positionStorageKey());
            // новый код chat: прежняя общая вкладка открывает первый доступный цех.
            const option=saved==='unassigned'?workshopPositions.value[0]:positions.value.find(position=>String(position.ID)===saved);
            savedPosition=option?.ID||0;
        }catch{/* Используем первую позицию. */}
        positionID.value=positions.value.some(position=>position.ID===savedPosition)?savedPosition:positions.value[0]?.ID||0;
    }catch(e){if(current===version)error.value=workError(e);}finally{if(current===version)loading.value=false;}
};
watch(()=>[route.params.id,route.params.bookId],load,{immediate:true});
onBeforeUnmount(()=>version++);
// --------- конец нового кода chat
</script>
<style scoped>
.group-tools,.group-tools .btn,.record-caption,.record-total,.record-material{display:flex;align-items:center;gap:8px}
.group-tools,.record-total{flex-wrap:wrap}
.group-tools .btn{min-height:33px;justify-content:center;border-radius:7px}
.records{border:1px solid var(--bs-border-color);border-radius:10px;overflow:hidden;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.record-caption,.record-total{background:#f6f8fb;padding:11px 14px;margin:0;font-size:13px;border-bottom:1px solid var(--bs-border-color)}
.record-caption{font-weight:600}
.record-caption i{color:var(--bs-primary);font-size:15px}
.record-caption span{color:#185aba;background:#e4efff;border-radius:20px;padding:3px 8px;font-size:12px}
.record-table th,.record-table td{padding:10px 12px;border-color:#e8edf4}
.record-table th{font-size:12px;white-space:nowrap;font-weight:600}
.record-table tbody tr:last-child td{border-bottom:0}
.record-table tbody tr:hover{--bs-table-bg:#f7faff}
.detach-row-leave-active{pointer-events:none}
@media (prefers-reduced-motion:no-preference){
    .detach-row-leave-active{transition:opacity .22s ease,transform .22s ease}
    .detach-row-leave-active td{background:#fff3cd;transition:padding-block .22s ease}
    .detach-row-leave-to{opacity:0;transform:translateX(-14px)}
    .record-table .detach-row-leave-to td{padding-block:0}
}
.record-date,.record-number{white-space:nowrap}
.record-date span{display:block;font-size:12px}
.record-number{text-align:right}
.record-name{width:39%}
.record-stock{width:24%;font-size:12px}
.record-stock strong{color:var(--bs-body-color);font-weight:600}
.record-stock div+div,.record-material+.record-material{border-top:1px solid #e8edf4}
.record-action{display:grid;place-items:center;flex:none;width:30px;height:30px;background:white;border:1px solid #dce3ed;border-radius:7px;color:#495c75;cursor:pointer;font-size:14px}
.record-action:hover,.record-action:focus-within{color:#0d6efd;background:#edf5ff;border-color:#99c1ff}
.record-action.remove{color:#dc3545}
.record-action.remove:hover,.record-action.exclude:is(:hover,:focus-within){color:#b02a37;background:#fff1f2;border-color:#f5a8b1}
.record-action.detach:is(:hover,:focus-visible){color:#856404;background:#fff3cd;border-color:#ffda6a}
.record-action:disabled,.record-action:has(:disabled){opacity:.5;cursor:default}
.record-total{border:0;border-top:1px solid var(--bs-border-color);gap:10px 22px}
.record-total>strong{margin-right:auto}
.record-total span strong{margin-left:5px;color:var(--bs-body-color)}
.record-material{padding:9px 14px;gap:14px}
@media(max-width:899px){
    .record-table,.record-table tbody{display:block}
    .record-table thead{display:none}
    .record-table tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border-bottom:1px solid var(--bs-border-color)}
    .record-table td{width:auto;padding:0;border:0;background:transparent}
    .record-table .table-primary{background:#edf5ff}
    .record-name,.record-stock{grid-column:1/-1}
    .record-controls{grid-area:1/2;justify-self:end;align-self:center}
    .record-number{text-align:left}
    .record-number::before{content:attr(data-label);margin-right:6px}
    .record-action{height:34px;width:34px}
}
@media(max-width:575px){
    .group-tools .btn{flex:1 1 100%;justify-content:flex-start}
    .record-total>strong{width:100%}
}
.work-section{background:white;font-size:13px}
.work-caption{display:flex;align-items:center;gap:8px;margin:0;padding:11px 16px;background:#f8f9fa;border-bottom:1px solid #dce3ed;border-radius:inherit;border-bottom-left-radius:0;border-bottom-right-radius:0;font-size:14px;font-weight:600}
.work-section .form-label{display:block;font-weight:500}
.work-section :is(.form-control,.form-select,.label-picker){margin-top:4px;font-weight:400}
.label-picker :deep(.multi-select-dropdown){margin-top:4px;max-height:min(250px,42vh)}
.label-picker :deep(.multi-select-option span){overflow-wrap:anywhere}
.source-entry{display:grid;grid-template-columns:84px minmax(0,1fr) 100px;gap:12px;padding:10px 0;align-items:baseline;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.source-entry+.source-entry{border-top:1px solid #e8edf4}
@media(max-width:575px){
    .source-entry{grid-template-columns:1fr 1fr;gap:4px}
    .source-title{grid-column:1/-1;grid-row:2}
}
.work-edit-panel {border:1px solid #aac9f5;border-radius:.5rem;scroll-margin-top:.75rem;}
.editor-heading {padding:16px;background:#f4f8ff;overflow-wrap:anywhere;font-size:12px}
.editor-icon {place-items:center;min-width:36px;height:36px;background:#e1edff;color:var(--bs-primary);border-radius:9px;font-size:18px}
.editor-link {font-size:15px;font-weight:600;line-height:1.35}
.material-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
@media(max-width:575px){.material-fields{grid-template-columns:minmax(0,1fr)}}
/* --------- новый код chat: переключатель режимов и поля периодов в стиле форм договора */
.export-label { float: none; width: auto; margin-bottom: 6px; font-size: 13px; font-weight: 600; }
.export-modes { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 3px; padding: 3px; border: 1px solid var(--bs-border-color); border-radius: 8px; background: var(--bs-tertiary-bg); }
.export-modes label { display: grid; place-items: center; padding: 5px 8px; border: 1px solid transparent; border-radius: 5px; line-height: 1.3; text-align: center; cursor: pointer; }
.export-selected { grid-column: 1 / -1; }
.export-modes .btn-check:checked + label { border-color: var(--bs-border-color); background: var(--bs-body-bg); color: var(--bs-primary); font-weight: 600; }
.export-modes .btn-check:focus-visible + label { outline: 2px solid var(--bs-primary); }
.export-period { margin-top: 14px; padding: 0 12px 12px; border: 1px solid var(--bs-border-color); border-radius: 8px; }
.export-period legend { padding: 0 4px; }
/* --------- конец нового кода chat */
/* новый код chat: кнопка изменения как в заданиях */
.task-action{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;border:0;border-radius:5px;background:transparent;color:#000;}
.task-action:hover{background:var(--bs-secondary-bg);color:var(--bs-primary);}
.task-action:focus-visible{outline:2px solid var(--bs-primary);outline-offset:1px;}
.task-action:disabled{opacity:.45;cursor:default;}
.position-page{font-size:13px}
.position-page .btn,.position-page .form-select{font-size:13px;}
/* новый код chat: компактная пагинация без изменения остальных кнопок */
.position-pagination .btn{font-size:11px;padding:2px 6px;line-height:1.3;border-radius:4px;}
.position-pagination .gap-1{gap:3px!important;}
.book-dots{position:absolute;right:-2px;top:-2px;display:flex;gap:2px}
.book-dots>span{width:5px;height:5px;border-radius:50%;box-shadow:0 0 0 1px white}
.book-dots .pending{background:#dc3545}
.book-dots .hours{background:#ffc107}
.book-dots .volume{background:#8034cf}
.form-label{font-weight:500;}
.table th,.table td{padding:8px 10px;}
.table th{font-weight:600;white-space:nowrap;}
.work-name{min-width:250px;white-space:pre-wrap;overflow-wrap:anywhere;}
/* новый код chat: название работы открывает расшифровку */
.work-link{border:0;background:none;padding:0;text-align:left;color:inherit;white-space:pre-wrap;font:inherit;cursor:pointer;}
.work-link:hover{text-decoration:underline;color:#0d6efd;}
.work-link:focus-visible{outline:2px solid #86b7fe;outline-offset:3px;}
.materials-cell{min-width:180px;font-size:12px;}
/* новый код chat: отмеченные работы показаны отдельно и исключены из общих итогов */
.accounted-row>td{background:#fce8e8;}
.book-row-number{display:inline-grid;grid-template-columns:1em 3ch;gap:8px;align-items:center;vertical-align:middle;font-variant-numeric:tabular-nums}
.book-row-number>span{grid-column:2}
.selected-work[draggable="true"],.selected-work[draggable="true"] .work-link{cursor:grab}
.drag-badge{position:fixed;left:-1000px;top:0;pointer-events:none;background:#0d6efd;color:white;padding:8px 14px;border-radius:9px;font-size:13px;font-weight:600;white-space:nowrap}
.target-action{display:grid;place-items:center;flex:0 0 24px;height:24px}
.attach-button{display:grid;place-items:center;width:24px;height:24px;padding:0;border:1px solid #b6d4fe;color:#0d6efd;background:#f2f7ff;border-radius:7px}
.attach-button:hover,.drop-active .attach-button{color:white;background:#0d6efd;border-color:#0d6efd}
.report-target.drop-ready>td{background-color:#f3f8ff}
.report-target.drop-active>td,.report-target.receiving>td{background-color:#dcecff}
.report-target.received>td{background-color:#e5f6ef}
.added-count{position:absolute;left:calc(50% + 15px);top:50%;transform:translateY(-50%);color:#146c43;font-size:12px;font-weight:600}
.moving .selected-work>td{background-color:#d6e8ff}
.moving .selected-work .work-link{color:#084298}
.selected-work>td{background-color:rgba(var(--bs-primary-rgb),.1);}
.selection-panel{display:grid;grid-template-rows:0fr;opacity:0}
.selection-panel.is-open{grid-template-rows:1fr;opacity:1}
@media (prefers-reduced-motion:no-preference){
    .selection-panel{transition:grid-template-rows 200ms ease-in-out,opacity 160ms ease}
    .book-entries tbody td,.report-target>td{transition:background-color 180ms ease}
    .report-target .work-link,.attach-button{transition:color 150ms ease,background-color 150ms ease,transform 160ms ease}
    .drop-active .work-link{transform:translateX(4px);color:#084298}
    .drop-active .attach-button,.attach-button:hover{transform:scale(1.1)}
    .attach-button,.added-count,.received .bi-check-circle-fill{animation:work-appear 180ms ease-out}
    @keyframes work-appear{from{opacity:0;scale:.85}to{opacity:1;scale:1}}
}
</style>
<style>
.work-book-indicator .tooltip-inner{max-width:min(440px,90vw);white-space:pre-line;text-align:left;padding:.5rem .75rem;overflow-wrap:anywhere}
.position-page,.position-dialog{
    --bs-body-color:#000;
    --bs-emphasis-color:#000;
    font-family:var(--bs-font-sans-serif);
    color:#000;
}
:is(.position-page,.position-dialog) .table{--bs-table-color:#000}
:is(.position-page,.position-dialog) .text-secondary{color:#000!important}
:is(.position-page,.position-dialog) :is(input,textarea,select,button){font-family:inherit}
</style>
<!-- --------- конец нового кода chat -->
